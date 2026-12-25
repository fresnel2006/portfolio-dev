import { useEffect, useRef } from "react";
import { wait } from "./webgl.js";

// Les scènes 3D se préparent après l'ouverture du site, une seule à la fois et pendant que la page ne défile pas :
// rien ne saute. Celle où le visiteur arrive passe devant les autres.
const queue = [];
let busy = false, still = 0;
const onScroll = () => { still = performance.now(); };

const near = ({ place }) => {
    const box = place()?.getBoundingClientRect();
    return Boolean(box) && box.top < window.innerHeight * 1.5 && box.bottom > window.innerHeight * -0.5;
};

async function run() {
    if (busy) return;
    busy = true;
    window.addEventListener("scroll", onScroll, { passive: true });
    let next = performance.now() + 350;
    while (queue.length) {
        const here = queue.find(near), now = performance.now();
        if (!here && (now < next || now - still < 350)) { await wait(120); continue; }
        const job = here ?? queue[0];
        queue.splice(queue.indexOf(job), 1);
        await Promise.race([job.start(), wait(8000)]);
        next = performance.now() + 900;
    }
    window.removeEventListener("scroll", onScroll);
    busy = false;
}

// on : la scène peut se préparer. order : son rang dans la page. place() : l'élément où elle se trouve.
// make(isDead) rend la scène, ou rien si elle a été quittée entre-temps. fail() : la page s'en passe.
export function useScene({ on, order, place, make, fail }) {
    const scene = useRef(null), latest = useRef(null);
    useEffect(() => { latest.current = { place, make, fail }; });

    useEffect(() => {
        if (!on) return;
        let dead = false;
        const job = {
            order,
            place: () => latest.current.place(),
            async start() {
                try {
                    const made = await latest.current.make(() => dead);
                    if (dead) made?.destroy();
                    else scene.current = made;
                } catch (error) {
                    console.warn("Scène 3D indisponible :", error.message);
                    if (!dead) latest.current.fail();
                }
            },
        };
        queue.push(job);
        queue.sort((a, b) => a.order - b.order);
        run();
        return () => {
            dead = true;
            if (queue.includes(job)) queue.splice(queue.indexOf(job), 1);
            scene.current?.destroy();
            scene.current = null;
        };
    }, [on, order]);

    return scene;
}
