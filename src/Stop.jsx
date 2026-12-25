import styles from "./Portfolio.module.css";
import Icon from "./Icon.jsx";

// Le texte d'un écran : dans la visite en 3D, et dans la galerie qui la remplace sans WebGL2
export default function Stop({ stop, onOpen }) {
    const { number, unit, title, text, facts, steps, links, more } = stop;
    return (
        <>
            {unit && <p className={styles.voyageUnit}><span className={styles.voyageHidden}>{number} </span>{unit}</p>}
            <h3 className={styles.voyageTitle}>{title}</h3>
            <p className={styles.voyageText}>{text}</p>
            {facts && (
                <dl className={styles.voyageFacts}>
                    {facts.map(([value, what]) => <div key={what}><dt>{what}</dt><dd>{value}</dd></div>)}
                </dl>
            )}
            {steps && (
                <ul className={styles.voyageSteps} aria-label="Les outils">
                    {steps.map(({ name, detail, icon }) => (
                        <li key={name}><Icon name={icon} /><span><strong>{name}</strong> <small>{detail}</small></span></li>
                    ))}
                </ul>
            )}
            {links && (
                <div className={styles.dashActions}>
                    {links.map(({ label, url, live }, i) => (
                        <a key={url} href={url} target="_blank" rel="noreferrer" className={i ? undefined : styles.dashCode}>
                            <Icon name={live ? "external" : "github"} /> {label}
                        </a>
                    ))}
                    {onOpen && <button type="button" onClick={onOpen}><Icon name="expand" /> Agrandir</button>}
                    {more && <a href="#projects">Du code à l'application</a>}
                </div>
            )}
        </>
    );
}
