import styles from "./Portfolio.module.css";

// Effets visuels du portfolio : bandeau défilant et titres animés lettre par lettre.
// Tout est fait maison (aucun script externe) pour garder une CSP stricte.

// ─── Bandeau de mots qui défile ──────────────────────────────────────────────

export function Marquee({ words }) {
    const renderRow = (prefix) =>
        words.map((w, i) => (
            <span key={`${prefix}-${w}`} className={styles.marqueeItem}>
                <span className={i % 2 ? styles.marqueeOutline : styles.marqueeFill}>{w}</span>
                <span className={styles.marqueeStar}>✦</span>
            </span>
        ));

    return (
        <div className={styles.marquee} aria-hidden="true">
            <div className={styles.marqueeTrack}>
                {renderRow("a")}
                {renderRow("b")}
            </div>
        </div>
    );
}

// ─── Titre animé lettre par lettre ───────────────────────────────────────────
// Chaque mot reste insécable : un titre ne se coupe jamais au milieu d'un mot.

export function SplitText({ text, delay = 0, step = 0.035 }) {
    let index = 0;
    return (
        <span className={styles.split} aria-label={text}>
            {text.split(" ").map((word, w) => (
                <span key={w} className={styles.splitWord} aria-hidden="true">
                    {[...word].map((ch, c) => {
                        const d = delay + index++ * step;
                        return <span key={c} className={styles.splitLetter} style={{ animationDelay: `${d}s` }}>{ch}</span>;
                    })}
                    {w < text.split(" ").length - 1 && " "}
                </span>
            ))}
        </span>
    );
}
