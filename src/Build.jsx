import { useEffect, useRef, useState } from "react";
import styles from "./Portfolio.module.css";
import Icon from "./Icon.jsx";
import { prefersReducedMotion } from "./motion.js";
import { useScene } from "./scene.js";

// ─── Du code à l'application, en 3D : les lignes d'un projet s'écrivent, traversent l'anneau,
// deviennent des fonctions et s'assemblent sur l'écran de l'appareil ───
// Les projets passent l'un après l'autre. Dès qu'on en choisit un, la scène reste dessus.

export default function Build({ projects, picked, onPick, ready, children }) {
    const stageRef = useRef(null);
    const canvasRef = useRef(null);
    const topRef = useRef(null);
    const stepsRef = useRef(null);
    const navRef = useRef(null);
    const [enabled, setEnabled] = useState(() => !prefersReducedMotion());
    const [turn, setTurn] = useState(0);
    const index = picked ? projects.findIndex((p) => p.title === picked) : turn % projects.length;
    const project = projects[index], next = projects[(index + 1) % projects.length];
    const online = project.links.find((link) => link.live), source = project.links.find((link) => !link.live);
    const phone = project.screen.size[0] < project.screen.size[1] ? "" : undefined;     // le texte laisse la place à un téléphone

    const latest = useRef(null);
    useEffect(() => { latest.current = { project, next, picked }; });

    const engine = useScene({
        on: enabled && ready, order: 1, place: () => stageRef.current,
        make: async (isDead) => {
            const { createChain } = await import("./chain/engine.js");
            if (isDead()) return null;
            const show = () => made?.show(latest.current.project, latest.current.next);
            const made = await createChain({
                canvas: canvasRef.current, stage: stageRef.current, top: topRef.current, bottom: stepsRef.current, isDead,
                onProgress: (p) => navRef.current?.style.setProperty("--p", p.toFixed(3)),
                onPhase: (step) => { if (stepsRef.current) stepsRef.current.dataset.step = step; },
                onCycle: () => { if (latest.current.picked) show(); else setTurn((t) => t + 1); },
            });
            show();
            return made;
        },
        fail: () => setEnabled(false),     // sans WebGL2, la liste des projets suffit
    });

    useEffect(() => {
        engine.current?.show(project, next);
        const nav = navRef.current, b = nav?.children[index];
        if (b) nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
    }, [engine, project, next, index]);

    if (!enabled) return <div className={styles.buildPlain}>{children}</div>;

    return (
        <div ref={stageRef} className={styles.buildStage}>
            <canvas ref={canvasRef} className={styles.buildCanvas} aria-hidden="true" />
            <div ref={topRef} className={styles.buildTop}>
                {children}
                <div className={styles.buildProject} data-phone={phone}>
                    <div key={project.title} className={styles.buildSwap}>
                        <h3>{project.title}</h3>
                        <p>{project.intro}</p>
                        <div className={styles.dashActions}>
                            {online && <a href={online.url} target="_blank" rel="noreferrer" className={source ? undefined : styles.dashCode}><Icon name="external" /> {online.label}</a>}
                            {source && <a href={source.url} target="_blank" rel="noreferrer" className={styles.dashCode}><Icon name="github" /> Voir le code</a>}
                        </div>
                    </div>
                </div>
            </div>
            <ol ref={stepsRef} className={styles.buildSteps} data-phone={phone}>
                <li><strong>Écrire</strong><span>De vraies lignes du projet</span></li>
                <li><strong>Assembler</strong><span>{project.tags.join(", ")}</span></li>
                <li><strong>Livrer</strong><span>{project.kind}</span></li>
            </ol>
            <div className={styles.voyageBar}>
                <div ref={navRef} className={`${styles.voyageNav} ${styles.buildNav}`}>
                    {projects.map((p, i) => (
                        <button key={p.title} type="button" data-on={i === index ? "" : undefined} aria-pressed={i === index} onClick={() => onPick(p.title)}>{p.short}</button>
                    ))}
                </div>
                <a href="#projets-detail" className={styles.voyageSkip}>Voir le détail</a>
            </div>
        </div>
    );
}
