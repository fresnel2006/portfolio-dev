import { useEffect, useRef } from "react";
import styles from "./Portfolio.module.css";
import { prefersReducedMotion } from "./motion.js";

// ─── Souris du visiteur ──────────────────────────────────────────────────────
// Le visiteur devient un curseur de l'essaim : la même flèche, un cadre qui vient
// s'accrocher aux éléments cliquables et une étiquette qui dit quoi faire.
// La flèche est un vrai curseur du système (CSS), donc sans aucun retard.

const REST = 30;        // taille du cadre quand il suit la souris
const GAP = 6;          // espace entre le cadre et l'élément accroché
const HELLO = 3500;     // durée de l'étiquette d'accueil (ms)

// Ce que l'étiquette ajoute : seulement ce que l'élément n'écrit pas déjà lui-même
const labelOf = (el) => {
    if (el.dataset.cursor !== undefined) return el.dataset.cursor;
    if (el.hasAttribute("download")) return "PDF";
    if (el.href?.startsWith("https://mail.google.com")) return "Ouvre Gmail";
    if (el.target === "_blank") return "Nouvel onglet";
    return "";
};

export default function Cursor({ ready }) {
    const frameRef = useRef(null);
    const labelRef = useRef(null);
    const hello = useRef(0);

    // « Vous » s'affiche au premier mouvement après l'ouverture, puis s'efface
    useEffect(() => {
        hello.current = ready ? -1 : 0;
    }, [ready]);

    useEffect(() => {
        if (!window.matchMedia("(pointer: fine)").matches || prefersReducedMotion()) return;
        const root = document.documentElement, frame = frameRef.current, label = labelRef.current;
        const now = { x: 0, y: 0, w: REST, h: REST };
        let mouse = null, target = null, down = false, scrolling = 0, raf = 0, last = 0, text = "";
        root.classList.add(styles.ownCursor);

        const pick = (el) => {
            target = el?.closest?.("a, button, [data-cursor]") ?? null;
        };

        const loop = (t) => {
            const dt = Math.min((t - last) / 1000, 0.05);
            last = t;
            if (target && !target.isConnected) target = null;
            // Pendant le défilement le cadre lâche l'élément : il ne traîne jamais derrière lui
            const held = target && !scrolling && target.dataset.frame !== "off" ? target.getBoundingClientRect() : null;
            const gap = down ? 1 : GAP;
            let goal = { x: mouse[0] + 5 - REST / 2, y: mouse[1] + 7 - REST / 2, w: REST, h: REST };
            if (held) {
                const x = Math.max(held.left - gap, 4), y = Math.max(held.top - gap, 4);
                goal = {
                    x, y,
                    w: Math.min(held.right + gap, root.clientWidth - 4) - x,
                    h: Math.min(held.bottom + gap, window.innerHeight - 4) - y,
                };
            }
            const k = 1 - Math.exp(-dt * (held ? 20 : 16));
            let rest = 0;
            for (const p in now) {
                now[p] += (goal[p] - now[p]) * k;
                rest = Math.max(rest, Math.abs(goal[p] - now[p]));
            }
            if (rest < 0.2) Object.assign(now, goal);
            frame.style.transform = `translate(${now.x}px, ${now.y}px)`;
            frame.style.width = `${now.w}px`;
            frame.style.height = `${now.h}px`;
            frame.classList.toggle(styles.sourisHeld, Boolean(held));

            if (hello.current === -1) hello.current = t + HELLO;
            const greet = hello.current > t;
            const word = down || scrolling ? "" : (target ? labelOf(target) : "") || (greet && !target ? "Vous" : "");
            if (word && word !== text) label.textContent = text = word;
            label.classList.toggle(styles.sourisOn, Boolean(word));
            // L'étiquette passe à gauche quand elle toucherait le bord droit
            const left = mouse[0] + 30 + label.offsetWidth > root.clientWidth;
            label.style.transform = `translate(${mouse[0] + (left ? -10 - label.offsetWidth : 18)}px, ${mouse[1] + 20}px)`;

            // Un élément accroché peut encore bouger : on le suit. Sinon la boucle s'arrête.
            raf = rest >= 0.2 || held || greet ? requestAnimationFrame(loop) : 0;
        };
        const wake = () => {
            if (raf || !mouse) return;
            last = performance.now();
            raf = requestAnimationFrame(loop);
        };

        const onMove = (e) => {
            if (e.pointerType !== "mouse") return;
            if (!mouse) Object.assign(now, { x: e.clientX - 10, y: e.clientY - 8 });
            mouse = [e.clientX, e.clientY];
            pick(e.target);
            frame.classList.add(styles.sourisOn);
            wake();
        };
        const onScroll = () => {
            clearTimeout(scrolling);
            scrolling = setTimeout(() => {
                scrolling = 0;
                // La page a bougé sous une souris immobile : ce n'est plus le même élément
                if (mouse) pick(document.elementFromPoint(...mouse));
                wake();
            }, 110);
            wake();
        };
        const press = (on) => () => {
            down = on;
            frame.classList.toggle(styles.sourisDown, on);
            wake();
        };
        const onDown = press(true), onUp = press(false);
        const onLeave = () => {
            target = null;
            hello.current = 0;
            frame.classList.remove(styles.sourisOn);
            label.classList.remove(styles.sourisOn);
        };

        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("pointerdown", onDown);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
        document.addEventListener("mouseleave", onLeave);
        return () => {
            cancelAnimationFrame(raf);
            clearTimeout(scrolling);
            root.classList.remove(styles.ownCursor);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("pointerdown", onDown);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);
            document.removeEventListener("mouseleave", onLeave);
        };
    }, []);

    return (
        <>
            <div ref={frameRef} className={styles.sourisFrame} aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            <div ref={labelRef} className={styles.sourisLabel} aria-hidden="true" />
        </>
    );
}
