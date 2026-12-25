import { useState } from "react";
import styles from "./Portfolio.module.css";
import Lightbox from "./Lightbox.jsx";
import Stop from "./Stop.jsx";
import { shots } from "./projects.js";
import { STOPS } from "./voyage/stops.js";

// ─── Les mêmes écrans, l'un sous l'autre : sans WebGL2 ou avec les animations réduites ───

export default function Gallery() {
    const [opened, setOpened] = useState(null);

    return (
        <section id="visite" className={styles.gallery}>
            <div className={`${styles.sectionHeader} ${styles.revealVisible}`}>
                <span className={styles.sectionTag}>Projets</span>
                <h2 className={styles.sectionTitle}>Mes projets en vrai</h2>
                <p className={styles.sectionSubtitle}>Neuf écrans de mes applications. Cliquez sur un écran pour le voir en grand.</p>
            </div>
            <div className={styles.galleryList}>
                {STOPS.filter((stop) => stop.page).map((stop) => {
                    const { src, size, title } = stop.page, open = () => setOpened(shots.indexOf(stop.page));
                    return (
                        <article key={stop.id} className={styles.galleryRow}>
                            <button type="button" className={styles.galleryShot} data-cursor="Agrandir" onClick={open} aria-label={`Agrandir : ${title}`}>
                                <img src={src} width={size[0]} height={size[1]} alt={`Capture : ${title}`} loading="lazy" />
                            </button>
                            <div><Stop stop={stop} onOpen={open} /></div>
                        </article>
                    );
                })}
            </div>
            {opened !== null && <Lightbox index={opened} onChange={setOpened} onClose={() => setOpened(null)} />}
        </section>
    );
}
