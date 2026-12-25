import styles from "./Portfolio.module.css";

// ─── Ce que je fais : lignes qui se remplissent au survol ────────────────────

const services = [
    {
        name: "Fullstack web",
        pitch: "Des applications web complètes, de l'interface à l'API.",
        text: "React, Vite, FastAPI, Spring Boot, PostgreSQL et Supabase. Authentification, rôles, tableaux de bord.",
        example: "GVIP · Gestion d'usine · ESATIC Évaluations",
    },
    {
        name: "Mobile",
        pitch: "Des applis Flutter utiles au quotidien.",
        text: "Flutter et Firebase, cartes interactives, géolocalisation et notifications push.",
        example: "Overflow · StarPole · Kiyotaka's Food",
    },
    {
        name: "Data",
        pitch: "Nettoyer, analyser et faire parler la donnée.",
        text: "SQL, PySpark, Pandas et DuckDB pour transformer des données brutes en indicateurs.",
        example: "Cacao & déforestation · Nettoyage de données",
    },
];

export function Services() {
    return (
        <section id="services" className={styles.sectionServices}>
            <div className={`${styles.sectionHeader} ${styles.sectionHeaderLeft}`}>
                <span className={styles.sectionTag}>Ce que je fais</span>
                <h2 className={styles.sectionTitle}>Trois terrains de jeu</h2>
            </div>
            <div className={styles.serviceList}>
                {services.map(({ name, pitch, text, example }, i) => (
                    <div key={name} className={styles.serviceRow} data-cursor>
                        <span className={styles.serviceNum}>{String(i + 1).padStart(2, "0")}</span>
                        <h3 className={styles.serviceName}>{name}</h3>
                        <div className={styles.serviceText}>
                            <strong>{pitch}</strong>
                            <p>{text}</p>
                            <span>{example}</span>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
