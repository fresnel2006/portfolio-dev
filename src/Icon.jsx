import { ICONS } from "./icons.js";
import styles from "./Portfolio.module.css";

// Une icône du site, dessinée en SVG : elle prend la taille et la couleur du texte autour
export default function Icon({ name, className = "" }) {
    const [w, h, path] = ICONS[name];
    return (
        <svg className={`${styles.icon} ${className}`} viewBox={`0 0 ${w} ${h}`} width={`${w / h}em`} height="1em" fill="currentColor" aria-hidden="true">
            <path d={path} />
        </svg>
    );
}
