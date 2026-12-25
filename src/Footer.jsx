import { memo, useEffect, useRef, useState } from "react";
import styles from "./Portfolio.module.css";
import { CV, EMAIL, mailLink } from "./contact.js";
import { LOGOS } from "./logos.js";
import { prefersReducedMotion } from "./motion.js";
import { useScene } from "./scene.js";

// ─── Le bas de page : le titre, les liens de contact et le nom en verre, éclairé par une lampe que la souris déplace ───
// Sans WebGL2, ou si l'utilisateur veut moins d'animations, les logos et le nom restent dessinés à plat.

const LINKS = [
    { logo: "github", name: "GitHub", detail: "fresnel2006", href: "https://github.com/fresnel2006", target: "_blank", rel: "noreferrer" },
    { logo: "linkedin", name: "LinkedIn", detail: "TRAORE Ange Fresnel", href: "https://linkedin.com/in/traore-ange-fresnel-a8324535b", target: "_blank", rel: "noreferrer" },
    { logo: "gmail", name: "Me contacter", detail: <>{EMAIL.split("@")[0]}<wbr />@{EMAIL.split("@")[1]}</> },     // coupée au bon endroit si la place manque
    { logo: "cv", name: "Mon CV", detail: "PDF à télécharger", href: CV, download: true },
];
const WORD = "Fresnel";

const Logo = ({ name }) => (
    <svg className={styles.footerLogo} viewBox="0 0 24 24" aria-hidden="true">
        {LOGOS[name].map(([path, color]) => <path key={path} d={path} fill={color} />)}
    </svg>
);

export default memo(function Footer({ ready }) {
    const stageRef = useRef(null);
    const canvasRef = useRef(null);
    const titleRef = useRef(null);
    const listRef = useRef(null);
    const nameRef = useRef(null);
    const [enabled, setEnabled] = useState(() => !prefersReducedMotion());
    const [copied, setCopied] = useState(false);

    useScene({
        on: enabled && ready, order: 3, place: () => stageRef.current,
        make: async (isDead) => {
            const { createSignature } = await import("./signature/engine.js");
            if (isDead()) return null;
            const slots = [...listRef.current.querySelectorAll(`.${styles.footerLogo}`)];
            return createSignature({
                canvas: canvasRef.current, name: nameRef.current, title: titleRef.current, links: slots.map((slot, i) => ({ slot, logo: LINKS[i].logo })),
                word: WORD.toUpperCase(), isDead,
            });
        },
        fail: () => setEnabled(false),
    });

    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 2400);
        return () => clearTimeout(timer);
    }, [copied]);
    const copy = () => navigator.clipboard.writeText(EMAIL).then(() => setCopied(true), () => {});

    return (
        <footer id="contact" ref={stageRef} className={`${styles.mainFooter} ${enabled ? styles.footerStage : ""}`}>
            <div className={styles.footerContent}>
                <h2 ref={titleRef}><span>Construisons </span><span>quelque chose </span><span>d'exceptionnel.</span></h2>
                <p>Ouvert aux collaborations techniques, opportunités de stage et projets stimulants.</p>
            </div>
            <div className={styles.footerScene}>
                {enabled && <canvas ref={canvasRef} aria-hidden="true" />}
                <ul ref={listRef} className={styles.footerLinks}>
                    {LINKS.map(({ logo, name, detail, ...link }) => (
                        <li key={logo}>
                            <a {...(logo === "gmail" ? mailLink() : link)}>
                                <Logo name={logo} />
                                <strong>{name}</strong>
                                <span>{detail}</span>
                            </a>
                        </li>
                    ))}
                </ul>
                {enabled
                    ? <div ref={nameRef} className={styles.signature} />
                    : <div className={styles.footerGiant} aria-hidden="true">{WORD}</div>}
                <div className={styles.footerBottom}>
                    <p>© 2026 TRAORE Ange Fresnel. Tous droits réservés.</p>
                    <button type="button" onClick={copy}>{copied ? "Adresse copiée" : "Copier mon adresse email"}</button>
                </div>
            </div>
        </footer>
    );
});
