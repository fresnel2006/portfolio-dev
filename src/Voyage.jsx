import { lazy, memo, Suspense, useRef, useState } from "react";
import styles from "./Portfolio.module.css";
import Lightbox from "./Lightbox.jsx";
import Stop from "./Stop.jsx";
import { prefersReducedMotion } from "./motion.js";
import { shots } from "./projects.js";
import { useScene } from "./scene.js";
import { STOPS, TRACK } from "./voyage/stops.js";

const Gallery = lazy(() => import("./Gallery.jsx"));

// ─── La visite : les écrans de mes applications sortent un par un d'un tourbillon de particules ───
// Le tourbillon est dessiné en WebGL (voyage/engine.js), et les captures y volent. À l'arrêt, les captures
// et les textes sont du vrai HTML : ils restent nets, lisibles et cliquables.

export default memo(function Voyage({ ready }) {
    const sectionRef = useRef(null);
    const stageRef = useRef(null);
    const canvasRef = useRef(null);
    const navRef = useRef(null);
    const captions = useRef([]);
    const screens = useRef([]);
    const [failed, setFailed] = useState(prefersReducedMotion);
    const [opened, setOpened] = useState(null);

    const onStop = (i) => {
        const nav = navRef.current;
        if (!nav) return;
        [...nav.children].forEach((b, k) => b.toggleAttribute("data-on", k === i));
        const b = nav.children[i];
        nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
    };
    const engine = useScene({
        on: ready && !failed, order: 0, place: () => sectionRef.current,
        make: async (isDead) => {
            const { createVoyage } = await import("./voyage/engine.js");
            if (isDead()) return null;
            return createVoyage({
                canvas: canvasRef.current, section: sectionRef.current, stage: stageRef.current,
                captions: captions.current, screens: screens.current, onStop, isDead,
            });
        },
        fail: () => setFailed(true),     // sans WebGL2, une galerie montre les mêmes écrans
    });

    if (failed) return <Suspense fallback={null}><Gallery /></Suspense>;
    const go = (i) => { if (engine.current) window.scrollTo({ top: engine.current.scrollFor(i) }); };
    const open = (stop) => setOpened(shots.indexOf(stop.page));

    return (
        <section id="visite" ref={sectionRef} className={styles.voyage} style={{ "--length": TRACK.length + 1 }} aria-label="Visite de mes projets">
            <div ref={stageRef} className={styles.voyageStage}>
                <canvas ref={canvasRef} className={styles.voyageCanvas} aria-hidden="true" />

                {STOPS.map((stop, i) => stop.page && (
                    <button
                        key={stop.id}
                        ref={(el) => { screens.current[i] = el; }}
                        type="button"
                        className={styles.voyageScreen}
                        data-cursor="Agrandir"
                        aria-label={`Agrandir : ${stop.page.title}`}
                        onClick={() => open(stop)}
                    >
                        <img alt="" draggable="false" />
                    </button>
                ))}

                {STOPS.map((stop, i) => (
                    <article key={stop.id} ref={(el) => { captions.current[i] = el; }} className={`${styles.voyageCaption} ${stop.page ? "" : styles.voyageWide}`}>
                        <Stop stop={stop} onOpen={stop.page && (() => open(stop))} />
                    </article>
                ))}

                <div className={styles.voyageBar}>
                    <div ref={navRef} className={styles.voyageNav}>
                        {STOPS.map((stop, i) => <button key={stop.id} type="button" onClick={() => go(i)}>{stop.name}</button>)}
                    </div>
                    <a href="#projects" className={styles.voyageSkip}>Passer la visite</a>
                </div>
            </div>
            {opened !== null && <Lightbox index={opened} onChange={setOpened} onClose={() => setOpened(null)} />}
        </section>
    );
});
