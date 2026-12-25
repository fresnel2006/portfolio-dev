import { useEffect, useRef } from "react";
import styles from "./Portfolio.module.css";

// Barre de défilement du site : un des curseurs de l'essaim glisse le long d'un rail
// et affiche le nom de la section. Un trait marque le début de chaque section.
const STOPS = [
    ["about", "Accueil"], ["experience", "Expérience"], ["visite", "Projets"], ["projects", "Du code à l'appli"],
    ["services", "Services"], ["skills", "Compétences"], ["certifications", "Certifications"], ["contact", "Contact"],
];
const NAVBAR = 80; // hauteur masquée par la barre de navigation
const TITLE = document.title, NAME = TITLE.split(" | ")[0];

export default function ScrollRail({ visible }) {
    const railRef = useRef(null);
    const fillRef = useRef(null);
    const thumbRef = useRef(null);
    const nameRef = useRef(null);
    const ticksRef = useRef([]);

    useEffect(() => {
        const rail = railRef.current;
        let stops = [], max = 1, height = 1, raf = 0, idle = 0, drag = null;

        const update = () => {
            raf = 0;
            const y = window.scrollY, k = Math.min(1, Math.max(0, y / max));
            thumbRef.current.style.transform = `translateY(${k * height}px)`;
            fillRef.current.style.transform = `scaleY(${k})`;
            const passed = stops.filter((s) => y + window.innerHeight * 0.4 >= s.top);
            const current = k > 0.995 ? stops.at(-1) : passed.at(-1) ?? stops[0];
            if (!current) return;
            nameRef.current.textContent = current.name;
            // Le titre de l'onglet suit la lecture
            const title = current === stops[0] ? TITLE : `${NAME} | ${current.name}`;
            if (document.title !== title) document.title = title;
        };
        const measure = () => {
            height = rail.clientHeight;
            max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            stops = STOPS.flatMap(([id, name], i) => {
                const el = document.getElementById(id);
                if (!el) return [];
                const top = el.getBoundingClientRect().top + window.scrollY;
                const at = Math.min(1, Math.max(0, (top - NAVBAR) / max));
                ticksRef.current[i].style.transform = `translateY(${at * height}px)`;
                return [{ id, name, top, at }];
            });
            update();
        };
        const show = () => {
            rail.setAttribute("data-on", "");
            clearTimeout(idle);
            idle = setTimeout(() => rail.removeAttribute("data-on"), 900);
        };
        const onScroll = () => {
            show();
            if (!raf) raf = requestAnimationFrame(update);
        };

        const ratio = (e) => Math.min(1, Math.max(0, (e.clientY - rail.getBoundingClientRect().top - (drag?.grip ?? 0)) / height));
        const onDown = (e) => {
            if (e.button) return;
            e.preventDefault();
            const gap = e.clientY - rail.getBoundingClientRect().top - (window.scrollY / max) * height;
            // Pris par le curseur : il ne saute pas sous la souris
            drag = { y: e.clientY, grip: gap > -8 && gap < 24 ? gap : 0, moved: false };
            rail.setPointerCapture(e.pointerId);
        };
        const onMove = (e) => {
            if (!drag) return;
            if (Math.abs(e.clientY - drag.y) > 3) drag.moved = true;
            if (drag.moved) window.scrollTo({ top: ratio(e) * max, behavior: "instant" });
        };
        const onUp = (e) => {
            if (!drag) return;
            const { moved, grip } = drag, k = ratio(e);
            drag = null;
            if (moved || grip) return;
            // Un clic près d'un trait amène au début de la section
            const near = stops.find((s) => Math.abs(s.at - k) * height < 9);
            window.scrollTo({ top: (near ? near.at : k) * max });
        };
        const onCancel = () => { drag = null; };

        const sizes = new ResizeObserver(measure);
        sizes.observe(document.body);
        window.addEventListener("resize", measure);
        window.addEventListener("scroll", onScroll, { passive: true });
        rail.addEventListener("pointerdown", onDown);
        rail.addEventListener("pointermove", onMove);
        rail.addEventListener("pointerup", onUp);
        rail.addEventListener("pointercancel", onCancel);
        measure();
        return () => {
            sizes.disconnect();
            cancelAnimationFrame(raf);
            clearTimeout(idle);
            window.removeEventListener("resize", measure);
            window.removeEventListener("scroll", onScroll);
            rail.removeEventListener("pointerdown", onDown);
            rail.removeEventListener("pointermove", onMove);
            rail.removeEventListener("pointerup", onUp);
            rail.removeEventListener("pointercancel", onCancel);
        };
    }, []);

    return (
        <div ref={railRef} className={`${styles.rail} ${visible ? styles.railReady : ""}`} data-cursor="" data-frame="off" aria-hidden="true">
            <span ref={fillRef} className={styles.railFill} />
            {STOPS.map(([id], i) => <span key={id} ref={(el) => { ticksRef.current[i] = el; }} className={styles.railTick} />)}
            <span ref={thumbRef} className={styles.railThumb}>
                <svg width="16" height="21" viewBox="0 0 16 21"><path d="M15 1v18l-4.8-4.5L2.3 14z" /></svg>
                <span ref={nameRef} className={styles.railName} />
            </span>
        </div>
    );
}
