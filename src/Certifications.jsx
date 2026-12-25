import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import styles from "./Portfolio.module.css";
import Icon from "./Icon.jsx";
import { prefersReducedMotion } from "./motion.js";
import { useScene } from "./scene.js";

// ─── Les certifications : un phare en 3D, chaque panneau de verre du tambour est un certificat ───
// La scène reste à l'écran pendant qu'on défile : le tambour tourne et les certificats passent un par un,
// écrits en clair à côté. La liste complète reste à un clic.

// Le logo d'un organisme, dessiné dans la page, devient une image pour la scène
const picture = (svg) => new Promise((resolve) => {
    const copy = svg.cloneNode(true), img = new Image();
    copy.setAttribute("width", 96);
    copy.setAttribute("height", 96);
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
});

function Card({ item, logo, delay }) {
    return (
        <a href={item.url} target="_blank" rel="noopener noreferrer" className={styles.certItem} data-cursor="Voir le certificat" style={{ animationDelay: `${delay}s` }}>
            <div className={styles.certOrg}><span className={styles.certOrgLogo}>{logo}</span>{item.org}</div>
            <h3 className={styles.certTitle}>{item.title}</h3>
            <div className={styles.certItemFooter}>
                <div className={styles.certBadgeItem}>{item.badge}</div>
                <span className={styles.certVerifyLink}>Vérifier</span>
            </div>
        </a>
    );
}

// tabs : { label, keep }, keep donne les catégories gardées. logos : le dessin de chaque organisme.
export default memo(function Certifications({ items, tabs, logos, subtitle, ready }) {
    const sectionRef = useRef(null);
    const canvasRef = useRef(null);
    const slotRef = useRef(null);
    const logosRef = useRef(null);
    const navRef = useRef(null);
    const [enabled, setEnabled] = useState(() => !prefersReducedMotion());
    const [asList, setAsList] = useState(!enabled);
    const [tab, setTab] = useState(0);
    const [{ i: shown, way }, setNow] = useState({ i: 0, way: 1 });
    const list = asList || !enabled;

    const groups = useMemo(() => tabs.map(({ keep }) => items.map((_, i) => i).filter((i) => !keep || keep.includes(items[i].category))), [items, tabs]);
    const chosen = groups[tab], now = items[shown], place = Math.max(chosen.indexOf(shown), 0);

    const latest = useRef(null);
    useEffect(() => { latest.current = chosen; });

    const engine = useScene({
        on: enabled && ready, order: 2, place: () => sectionRef.current,
        make: async (isDead) => {
            const [{ createLighthouse }, images] = await Promise.all([
                import("./phare/engine.js"),
                Promise.all([...logosRef.current.children].map(async (el) => [el.dataset.org, await picture(el.firstElementChild)])),
            ]);
            if (isDead()) return null;
            const made = await createLighthouse({
                canvas: canvasRef.current, section: sectionRef.current, slot: slotRef.current, items, logos: new Map(images), isDead,
                onShow: (i, to) => setNow({ i, way: to }),
                onProgress: (p) => navRef.current?.style.setProperty("--p", p.toFixed(3)),
            });
            made?.choose(latest.current);
            return made;
        },
        fail: () => setEnabled(false),     // sans WebGL2, la liste suffit
    });

    // Un autre onglet, ou la liste : la section change de hauteur, on repart de son début
    const restart = useRef(false);
    useLayoutEffect(() => {
        if (!restart.current) return;
        restart.current = false;
        window.scrollTo({ top: sectionRef.current.getBoundingClientRect().top + window.scrollY, behavior: "instant" });
    }, [tab, asList]);

    useEffect(() => { engine.current?.choose(chosen); }, [engine, chosen]);

    const pick = (k) => {
        if (k === tab) return;
        restart.current = !list;
        setTab(k);
        setNow({ i: groups[k][0], way: 1 });
        const nav = navRef.current, b = nav.children[k];
        nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
    };
    const flip = () => {
        restart.current = true;
        setAsList(!asList);
    };
    const go = (by) => engine.current?.go(by);

    return (
        <section id="certifications" ref={sectionRef} className={styles.phareSection} data-list={list ? "" : undefined} style={{ "--steps": chosen.length - 1 }}>
            <div className={styles.phareStage}>
                {enabled && <canvas ref={canvasRef} className={styles.phareCanvas} aria-hidden="true" hidden={list} />}
                <div className={styles.phareText}>
                    <div className={`${styles.sectionHeader} ${styles.phareHeader}`}>
                        <span className={styles.sectionTag}>Validations</span>
                        <h2 className={styles.sectionTitle}>Certifications professionnelles</h2>
                        <p className={styles.sectionSubtitle}>{subtitle}</p>
                    </div>
                    {!list && (
                        <div className={styles.phareNow}>
                            <div key={shown} className={styles.phareSwap} style={{ "--way": way }}>
                                <p className={styles.phareOrg}>{logos[now.org]}<span><strong>{now.org}</strong>{now.badge}</span></p>
                                <h3>{now.title}</h3>
                            </div>
                            <div className={styles.dashActions}>
                                <a href={now.url} target="_blank" rel="noopener noreferrer" className={styles.dashCode}>Voir le certificat</a>
                                <span className={styles.phareMoves}>
                                    <button type="button" aria-label="Certificat précédent" disabled={!place} onClick={() => go(-1)}><Icon name="left" /></button>
                                    <span>{place + 1} sur {chosen.length}</span>
                                    <button type="button" aria-label="Certificat suivant" disabled={place === chosen.length - 1} onClick={() => go(1)}><Icon name="right" /></button>
                                </span>
                            </div>
                        </div>
                    )}
                </div>
                {enabled && <div ref={slotRef} className={styles.phareSlot} hidden={list} data-cursor="Tourner" data-frame="off" />}
                {enabled && <div ref={logosRef} hidden>{Object.entries(logos).map(([org, svg]) => <span key={org} data-org={org}>{svg}</span>)}</div>}
                {list ? (
                    <div className={styles.certsGrid}>
                        {chosen.map((i, k) => <Card key={i} item={items[i]} logo={logos[items[i].org]} delay={Math.min(k * 0.03, 0.4)} />)}
                    </div>
                ) : (
                    // Pour les lecteurs d'écran : tous les certificats, pas seulement celui de face
                    <ul className={styles.voyageHidden}>
                        {items.map(({ title, org, url }) => <li key={title}><a href={url} target="_blank" rel="noopener noreferrer" tabIndex={-1}>{title}, {org}</a></li>)}
                    </ul>
                )}
                <div className={styles.voyageBar}>
                    <div ref={navRef} className={`${styles.voyageNav} ${list ? "" : styles.buildNav}`}>
                        {tabs.map(({ label }, k) => (
                            <button key={label} type="button" data-on={k === tab ? "" : undefined} aria-pressed={k === tab} onClick={() => pick(k)}>{label} ({groups[k].length})</button>
                        ))}
                    </div>
                    {enabled && <button type="button" className={styles.voyageSkip} onClick={flip}>{list ? "Voir en 3D" : "Voir la liste"}</button>}
                </div>
            </div>
        </section>
    );
});
