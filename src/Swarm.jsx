import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./Portfolio.module.css";
import { opening as intro } from "./opening.js";

// Un essaim de curseurs construit la page. À l'ouverture le badge pend seul à l'écran,
// puis chaque curseur trace le cadre d'un élément et le contenu se dévoile dedans.
// Au défilement, chaque section est déjà là en sombre
// et les curseurs viennent l'allumer élément par élément.
// Les curseurs volent sur un canvas fixe. Les cadres, eux, sont posés dans la page,
// à côté de leur élément : même en défilant très vite ils ne bougent pas par rapport à lui.

// Durées en secondes. Tout est court : le visiteur doit pouvoir lire presque tout de suite.
const DRAW = 0.46;      // tracé du cadre, le contenu se dévoile dedans en même temps
const FADE = 0.45;      // disparition du cadre
const PATIENCE = 2500;  // badge trop long à préparer (ms) : le site s'affiche sans l'attendre
const LIMIT = 6000;     // dans tous les cas, le site est ouvert après ce délai
const MAX_WAIT = 0.18;  // au-delà, un élément se construit sans attendre un curseur
const DIM = 0.34;       // lumière d'un élément que les curseurs n'ont pas encore allumé (voir le CSS)
const GREEN = "16 185 129";
const BLUE = "96 165 250";

const pick = (names) => names.map((n) => `.${styles[n]}`).join(", ");

// Texte : simple cadre
const TEXTS = pick([
    "navLogo", "monoLabel", "heroDescription", "sectionTag", "sectionTitle", "sectionSubtitle",
    "pathStep", "aboutItem", "figure", "mission", "stageHead",
]) + `, .${styles.skillsCategory} > h3, .${styles.footerContent} > *`;
// Bloc : cadre avec un aplat qui s'efface
const BLOCKS = pick([
    "navLinks", "heroBadges", "heroActions", "heroMore", "badgeScene", "marquee",
    "galleryRow", "projMenu", "dashActions", "serviceRow",
    "techBadgePro", "techBadgeSimple", "projHead", "projDetail", "certItem", "stageMap", "phareNow",
]);
// Titre d'accueil : il garde sa propre animation lettre par lettre
const LETTERS = pick(["heroLine"]);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

const show = (el) => el.removeAttribute("data-swarm");

function createSwarm(canvas, layer, { opening, onReveal, onDone }) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
        onReveal();
        onDone();
        return { destroy() { } };
    }

    const navbar = document.querySelector(`.${styles.navbar}`);
    let W = 0, H = 0, raf = 0, last = 0, clock = 0;
    let phase = opening ? "swarm" : "live";
    let openingJobs = null;
    let revealAt = Infinity;
    const jobs = [];
    const kinds = new Map();

    const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        W = canvas.clientWidth;
        H = canvas.clientHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    Object.assign(intro, { on: opening, failed: false, ready: false, seen: false, leave() { } });
    const born = performance.now();

    // ── Curseurs ──
    const cursors = Array.from({ length: W < 700 ? 11 : 20 }, (_, i) => ({
        i, x: -60, y: -60, px: -60, py: -60, rot: 0, mode: "away", seed: Math.random() * 6.28, until: 0,
    }));

    const placeOutside = (c, x, y) => {
        // Entre par le bord le plus proche de sa cible
        const side = [x, W - x, H - y].indexOf(Math.min(x, W - x, H - y));
        c.x = side === 0 ? -30 : side === 1 ? W + 30 : x + (Math.random() - 0.5) * 200;
        c.y = side === 2 ? H + 30 : y + (Math.random() - 0.5) * 240;
        c.px = c.x;
        c.py = c.y;
    };

    const fly = (c, x, y, dur, mode) => {
        const dx = x - c.x, dy = y - c.y, bend = (Math.random() - 0.5) * 0.7;
        Object.assign(c, {
            mode, t0: clock, dur, fx: c.x, fy: c.y,
            // Trajectoire courbe, jamais une ligne droite
            cx: c.x + dx / 2 - dy * bend, cy: c.y + dy / 2 + dx * bend, tx: x, ty: y,
        });
    };

    const alongCurve = (c) => {
        const k = clamp((clock - c.t0) / c.dur, 0, 1), t = easeInOut(k), u = 1 - t;
        c.x = u * u * c.fx + 2 * u * t * c.cx + t * t * c.tx;
        c.y = u * u * c.fy + 2 * u * t * c.cy + t * t * c.ty;
        return k === 1;
    };

    const moveCursor = (c, dt) => {
        if (c.mode === "away") return;
        c.px = c.x;
        c.py = c.y;
        if (c.mode === "fly") {
            alongCurve(c);
        } else if (c.mode === "rest") {
            c.x += Math.cos(c.seed + clock * 1.6) * 16 * dt;
            c.y += Math.sin(c.seed * 2 + clock * 1.9) * 16 * dt;
            if (clock > c.until) {
                const left = c.x < W / 2;
                fly(c, left ? -40 : W + 40, clamp(c.y + (Math.random() - 0.3) * 260, -20, H + 20), 0.85, "leave");
            }
        } else if (c.mode === "leave" && alongCurve(c)) {
            c.mode = "away";
        }
        // En vol la pointe suit la trajectoire, au travail le curseur se redresse
        const vx = c.x - c.px, vy = c.y - c.py;
        const free = c.mode === "leave" || (c.mode === "fly" && clock - c.t0 < c.dur * 0.6);
        const goal = free && Math.hypot(vx, vy) > 0.4 ? Math.atan2(vy, vx) + 2.36 : 0;
        const diff = Math.atan2(Math.sin(goal - c.rot), Math.cos(goal - c.rot));
        c.rot += diff * (1 - Math.exp(-dt * 12));
    };

    const drawCursor = (c, color) => {
        if (c.mode === "away") return;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 16.5);
        ctx.lineTo(4.4, 12.4);
        ctx.lineTo(11.6, 12);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    };

    // ── Cadres ──
    const colorOf = (c) => (c.i % 5 === 0 ? `rgb(${GREEN})` : c.i % 5 === 2 ? `rgb(${BLUE})` : "#fff");

    // Un élément fixe ou collé à l'écran garde son cadre avec lui, les autres dans la page
    const hostOf = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            if (/sticky|fixed/.test(getComputedStyle(p).position)) return p;
        }
        return layer;
    };

    const makeBox = (job) => {
        const box = document.createElement("div"), c = job.cursor;
        box.className = `${styles.swarmBox} ${openingJobs?.includes(job) ? styles.swarmGuides : ""}`;
        box.setAttribute("aria-hidden", "true");
        box.style.setProperty("--c", job.color);
        box.innerHTML = `${job.kind === "block" ? "<u></u>" : ""}<i></i><i></i><i></i><i></i><b></b>`
            + (c ? `<svg width="12" height="17"><path d="M0 0V16.5L4.4 12.4 11.6 12Z" fill="${colorOf(c)}" stroke="rgba(0,0,0,.75)" stroke-width="1.2"/></svg>` : "");
        job.host.append(box);
        job.box = box;
    };

    // Tout est mesuré avant d'écrire quoi que ce soit : une seule mise en page par image, quel que soit le nombre de cadres
    const measure = (job) => {
        job.host ??= hostOf(job.el);
        const o = job.host.getBoundingClientRect();
        job.from = { x: o.left + job.host.clientLeft, y: o.top + job.host.clientTop };
        job.rect = job.el.getBoundingClientRect();
    };

    const placeBox = (job, x, y, w, h, alpha, fill) => {
        if (!job.box) makeBox(job);
        const { box, from } = job, label = box.querySelector("b"), flat = box.querySelector("u");
        box.style.transform = `translate(${Math.round(x - from.x)}px, ${Math.round(y - from.y)}px)`;
        box.style.width = `${Math.round(w)}px`;
        box.style.height = `${Math.round(h)}px`;
        box.style.opacity = alpha;
        if (flat) flat.style.opacity = 0.2 * fill;
        // Coin plus bas que l'écran : le curseur reste visible au bord du cadre
        if (job.cursor) box.querySelector("svg").style.top = `${Math.min(h, H - 6 - y)}px`;
        label.hidden = w <= 150 || h <= 60;
        label.textContent = `${Math.round(w)} × ${Math.round(h)}`;
    };

    // ── Construction d'un élément ──
    const addJob = (el) => {
        const kind = kinds.get(el);
        if (!kind) return null;
        kinds.delete(el);
        observer.unobserve(el);
        const job = {
            el, kind, state: "queue",
            // Départs décalés, pour que les curseurs ne bougent pas tous ensemble
            t0: clock + Math.random() * (phase === "scatter" ? 0.16 : 0.05),
            color: GREEN,
            // Au défilement, l'élément est déjà là en sombre : le curseur l'allume
            live: phase === "live",
        };
        jobs.push(job);
        wake();
        return job;
    };

    const finish = (job) => {
        if (job.state === "done") return;
        if (!job.lit) show(job.el);
        job.state = "done";
        if (job.cursor) {
            // Le curseur quitte le cadre et retourne sur le canvas
            job.box?.querySelector("svg")?.remove();
            job.cursor.mode = "rest";
            job.cursor.until = clock + 0.6 + Math.random() * 0.8;
            job.cursor = null;
        }
    };

    const revealContent = (job) => {
        const { el } = job, duration = DRAW * 1000;
        if (job.kind === "letters") { show(el); return; }
        if (!job.live) {
            show(el);
            el.animate({ clipPath: ["inset(0 100% 70% 0)", "inset(-6px)"] }, { duration, easing: "cubic-bezier(0.4, 0, 0.3, 1)" });
            return;
        }
        // Un masque : pleine lumière dans le cadre tiré par le curseur, le reste encore sombre
        job.lit = true;
        el.setAttribute("data-swarm", "lit");
        const over = () => show(el);
        if (getComputedStyle(el).maskImage !== "none") {
            el.animate({ opacity: [DIM, 1] }, { duration }).finished.then(over, over);
            return;
        }
        const maskImage = `linear-gradient(#000, #000), linear-gradient(rgba(0, 0, 0, ${DIM}), rgba(0, 0, 0, ${DIM}))`;
        el.animate([
            { maskImage, maskRepeat: "no-repeat", maskSize: "0% 0%, 100% 100%" },
            { maskImage, maskRepeat: "no-repeat", maskSize: "100% 100%, 100% 100%" },
        ], { duration, easing: "cubic-bezier(0.65, 0, 0.35, 1)" }).finished.then(over, over);
    };

    const start = (job, r) => {
        if (clock < job.t0) return;
        let best = null, bestD = Infinity;
        const x = clamp(r.left, 0, W), y = clamp(r.top, 0, H);
        for (const c of cursors) {
            if (c.mode === "fly" || c.mode === "work") continue;
            const d = c.mode === "away" ? 900 : Math.hypot(c.x - x, c.y - y);
            if (d < bestD) { best = c; bestD = d; }
        }
        if (!best && clock - job.t0 < MAX_WAIT) return;
        job.t0 = clock;
        if (!best) { job.state = "draw"; revealContent(job); return; }
        if (best.mode === "away") placeOutside(best, x, y);
        const dist = Math.hypot(best.x - x, best.y - y);
        fly(best, x, y, clamp(dist / 2400, 0.18, 0.36), "fly");
        job.cursor = best;
        job.state = "fly";
    };

    const stepJob = (job) => {
        if (!job.el.isConnected) { finish(job); return; }
        const r = job.rect;
        // Déjà sorti de l'écran : on affiche sans animer
        if (r.bottom < 0 || r.top > H || !r.width) { finish(job); return; }
        if (job.state === "queue") start(job, r);
        const c = job.cursor;
        const x = Math.max(r.left - 4, 1), y = r.top - 4;
        const w = Math.min(r.right + 4, W - 1) - x, h = r.height + 8;
        let k = 1, alpha = 1, fill = 0;

        if (job.state === "fly") {
            // La cible bouge si le visiteur défile
            c.tx = x;
            c.ty = clamp(y, 0, H);
            if (clock - c.t0 < c.dur) return;
            c.mode = "work";
            job.state = "draw";
            job.t0 = clock;
            revealContent(job);
        }
        const t = clock - job.t0;
        if (job.state === "draw") {
            k = easeInOut(clamp(t / DRAW, 0, 1));
            fill = 1 - k;
            if (c) { c.x = x + w * k; c.y = clamp(y + h * k, 0, H - 4); }
            if (t >= DRAW) { finish(job); job.state = "fade"; job.t0 = clock; }
        } else if (job.state === "fade") {
            alpha = 1 - clamp(t / FADE, 0, 1);
            if (alpha === 0) job.state = "done";
        } else return;

        placeBox(job, x, y, w * k, h * k, alpha, fill);
    };

    // ── Ouverture ──
    const scatter = () => {
        if (phase !== "swarm") return;
        phase = "scatter";
        intro.leave();
        intro.on = false;
        show(navbar);
        const visible = [...kinds.keys()].filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width && r.bottom > 0 && r.top < H;
        });
        openingJobs = visible.map(addJob).filter(Boolean);
        kinds.forEach((kind, el) => el.hasAttribute("data-swarm") && el.setAttribute("data-swarm", "dim"));
        phase = "live";
        revealAt = clock + 0.1;
    };

    const endOpening = () => {
        openingJobs = null;
        onDone();
    };

    const frame = (now) => {
        // La première image peut être datée d'avant le départ : le temps ne recule jamais
        const dt = clamp((now - last) / 1000, 0, phase === "swarm" ? 0.1 : 0.05);
        last = now;
        clock += dt;
        ctx.clearRect(0, 0, W, H);

        if (phase === "swarm" && (intro.seen || intro.failed || now - born > (intro.ready ? LIMIT : PATIENCE))) scatter();
        if (clock >= revealAt) { revealAt = Infinity; onReveal(); }

        cursors.forEach((c) => moveCursor(c, dt));
        jobs.forEach(measure);
        jobs.forEach(stepJob);
        for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].state === "done") jobs.splice(i, 1)[0].box?.remove();
        if (openingJobs && revealAt === Infinity && openingJobs.every((j) => j.state === "done")) endOpening();
        // Au travail, le curseur est dessiné dans le cadre lui-même
        cursors.forEach((c) => { if (c.mode !== "work") drawCursor(c, colorOf(c)); });

        // Plus rien à dessiner : la boucle s'arrête jusqu'à la prochaine section
        const busy = phase === "swarm" || openingJobs || jobs.length || cursors.some((c) => c.mode !== "away");
        raf = busy ? requestAnimationFrame(frame) : 0;
        if (!raf) canvas.style.visibility = "hidden";     // un calque de moins à superposer pendant le défilement
    };

    const wake = () => {
        if (raf) return;
        canvas.style.visibility = "";
        last = performance.now();
        raf = requestAnimationFrame(frame);
    };

    // ── Quels éléments, et quand ──
    const observer = new IntersectionObserver((entries) => {
        if (phase !== "live") return;
        for (const e of entries) {
            if (!e.isIntersecting) continue;
            // Un grand bloc attend d'être assez visible pour qu'on le voie se construire
            const enough = kinds.get(e.target) !== "block" || e.intersectionRatio >= 0.1 || e.intersectionRect.height > H * 0.12;
            if (enough) addJob(e.target);
        }
    }, { threshold: [0, 0.1, 0.3] });

    const register = (selector, kind) => {
        document.querySelectorAll(selector).forEach((el) => {
            if (el.closest(`.${styles.voyage}, .${styles.buildStage}`)) return;     // les scènes 3D animent déjà leurs textes
            if (!opening && (kind === "letters" || el.getBoundingClientRect().top < H)) return;
            kinds.set(el, kind);
        });
    };
    register(TEXTS, "text");
    register(BLOCKS, "block");
    register(LETTERS, "letters");
    // Un élément contenu dans un autre se construit avec lui
    for (const el of [...kinds.keys()]) {
        for (let p = el.parentElement; p; p = p.parentElement) {
            if (kinds.has(p)) { kinds.delete(el); break; }
        }
    }
    const tops = [...kinds.keys()].map((el) => el.getBoundingClientRect().top);     // tout est lu avant d'écrire : une seule mise en page
    [...kinds].forEach(([el, kind], i) => {
        if (kind !== "letters") el.setAttribute("data-swarm", tops[i] < H ? "wait" : "dim");
        observer.observe(el);
    });

    if (opening) {
        navbar.setAttribute("data-swarm", "nav");
        wake();
    }

    const skip = () => {
        scatter();
        if (!openingJobs) return;
        openingJobs.forEach(finish);
        revealAt = Infinity;
        onReveal();
        endOpening();
    };

    const onKey = (e) => {
        // Recharger la page (F5, Ctrl + R) ne doit pas compter comme "passer"
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(F\d|Shift)/.test(e.key)) return;
        skip();
    };

    // Défiler pendant l'ouverture lance tout de suite la construction
    window.addEventListener("wheel", scatter, { passive: true });
    window.addEventListener("touchmove", scatter, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", skip);
    window.addEventListener("resize", resize);

    return {
        destroy() {
            cancelAnimationFrame(raf);
            observer.disconnect();
            jobs.forEach((job) => job.box?.remove());
            window.removeEventListener("wheel", scatter);
            window.removeEventListener("touchmove", scatter);
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("pointerdown", skip);
            window.removeEventListener("resize", resize);
            document.querySelectorAll("[data-swarm]").forEach(show);
        },
    };
}

export default function Swarm({ opening, onReveal, onDone }) {
    const canvasRef = useRef(null);
    const layerRef = useRef(null);
    const [withOpening] = useState(opening);

    // Avant le premier affichage, pour que le contenu ne clignote pas
    useLayoutEffect(() => {
        const swarm = createSwarm(canvasRef.current, layerRef.current, { opening: withOpening, onReveal, onDone });
        return () => swarm.destroy();
    }, [withOpening, onReveal, onDone]);

    // Une impression montre toujours la page entière
    useEffect(() => {
        const showAll = () => document.querySelectorAll("[data-swarm]").forEach(show);
        window.addEventListener("beforeprint", showAll);
        return () => window.removeEventListener("beforeprint", showAll);
    }, []);

    return (
        <>
            <div ref={layerRef} className={styles.swarmLayer} aria-hidden="true" />
            <canvas ref={canvasRef} className={styles.swarm} aria-hidden="true" />
        </>
    );
}
