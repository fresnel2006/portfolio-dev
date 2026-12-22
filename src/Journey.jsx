import { useEffect, useRef, useState } from "react";
import styles from "./Portfolio.module.css";
import logo from "./assets/smart-software-services.webp";
import { createMap } from "./journey/map.js";
import { prefersReducedMotion } from "./motion.js";

// Parcours, repris du CV
const missions = [
    {
        title: "GVIP Mobility Intelligence",
        text: "Participation à ce projet de recherche et développement : détecter les événements et prédire les flux de voyageurs entre les villes du pays, de la collecte des données au scoring et au dashboard.",
    },
    {
        title: "Nettoyage d'un fichier Parquet",
        text: "Conception du pipeline qui le rend directement exploitable par l'application.",
    },
    {
        title: "Villes et communes de Côte d'Ivoire",
        text: "Conception d'un pipeline ETL qui extrait, nettoie et structure leurs données, puis les charge dans la base d'une application web.",
    },
];

const figures = [
    ["6 mois", "de stage en data et intelligence artificielle"],
    ["13+", "pipelines de nettoyage et ETL conçus"],
    ["15+", "certifications en data et développement"],
];

const path = [
    { year: "2025", when: "2025 - 2026", title: "Créateur indépendant", text: "Applications mobiles Flutter et backends Spring Boot, disponibles sur GitHub." },
    { year: "2023", when: "2023 - aujourd'hui", title: "Licence Technologie du Web et Image Numérique (TWIN)", text: "ESATIC, Abidjan. Licence 3 en cours." },
    { year: "2022", when: "2022", title: "Baccalauréat série C", text: "Abidjan, Côte d'Ivoire." },
];

const about = [
    ["Je recherche", "Un stage ou un projet en développement web, mobile ou data, en présentiel ou en télétravail."],
    ["Langues", "Français, anglais."],
    ["Centres d'intérêt", "Intelligence artificielle, cloud computing, cybersécurité, données décisionnelles."],
];

const TURN = 6500; // temps passé sur chaque mission (ms), repris dans le CSS

export default function Journey() {
    const [active, setActive] = useState(0);
    const [auto, setAuto] = useState(() => !prefersReducedMotion());
    const [seen, setSeen] = useState(false);
    const canvasRef = useRef(null);
    const mapRef = useRef(null);

    useEffect(() => {
        const map = createMap(canvasRef.current, prefersReducedMotion());
        mapRef.current = map;
        const watcher = new IntersectionObserver(([e]) => {
            map.run(e.isIntersecting);
            setSeen(e.isIntersecting);
        }, { threshold: 0.15 });
        watcher.observe(canvasRef.current);
        return () => {
            watcher.disconnect();
            map.destroy();
        };
    }, []);

    useEffect(() => { mapRef.current.show(active); }, [active]);

    // Les missions défilent seules, jusqu'à ce que le visiteur en choisisse une
    useEffect(() => {
        if (!auto || !seen) return;
        const timer = setTimeout(() => setActive((active + 1) % missions.length), TURN);
        return () => clearTimeout(timer);
    }, [auto, seen, active]);

    const choose = (i) => {
        setAuto(false);
        setActive(i);
    };

    return (
        <section id="experience" className={styles.sectionExperience}>
            <div className={styles.stage}>
                <div>
                    <div className={`${styles.sectionHeader} ${styles.sectionHeaderLeft}`}>
                        <span className={styles.sectionTag}>Parcours</span>
                        <h2 className={styles.sectionTitle}>Expérience</h2>
                    </div>
                    <div className={styles.stageHead}>
                        <img src={logo} alt="" width="58" height="64" />
                        <p><strong>Smart Software Services</strong>Juin à novembre 2026</p>
                        <h3>Stage Data / Intelligence Artificielle</h3>
                    </div>
                    <ol className={`${styles.missions} ${auto && seen ? styles.missionsAuto : ""}`}>
                        {missions.map(({ title, text }, i) => (
                            <li
                                key={title}
                                className={`${styles.mission} ${i === active ? styles.missionOn : ""}`}
                                onPointerEnter={(e) => { if (e.pointerType === "mouse") choose(i); }}
                            >
                                <button type="button" aria-pressed={i === active} onClick={() => choose(i)}>{title}</button>
                                <p>{text}</p>
                            </li>
                        ))}
                    </ol>
                </div>
                <figure className={styles.stageMap}>
                    <canvas ref={canvasRef} aria-hidden="true" />
                    <figcaption>Carte dessinée avec les lieux de mon projet Hôtels & restaurants. Trajets illustratifs.</figcaption>
                </figure>
            </div>

            <dl className={styles.figures}>
                {figures.map(([value, name]) => (
                    <div key={value} className={styles.figure}>
                        <dt>{name}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>

            <ol className={styles.path}>
                {path.map(({ year, when, title, text }) => (
                    <li key={year} className={styles.pathStep}>
                        <span className={styles.pathYear} aria-hidden="true">{year}</span>
                        <div>
                            <h3>{title}</h3>
                            <p>{text}</p>
                        </div>
                        <span className={styles.pathWhen}>{when}</span>
                    </li>
                ))}
            </ol>

            <dl className={styles.aboutMe}>
                {about.map(([name, value]) => (
                    <div key={name} className={styles.aboutItem}>
                        <dt>{name}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}
