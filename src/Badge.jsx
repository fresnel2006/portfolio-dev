import { useEffect, useRef, useState } from "react";
import styles from "./Portfolio.module.css";
import Avatar from "./Avatar.jsx";
import { clamp, prefersReducedMotion } from "./motion.js";
import { drawBack, drawFront, drawStrap, loadImage } from "./badge/art.js";
import { createRig, sub } from "./badge/physics.js";
import { createRenderer } from "./badge/render.js";
import { DEPTH } from "./badge/shaders.js";
import { opening } from "./opening.js";

// Le portrait devient un badge accroché à un cordon : on l'attrape, on le tire, on le lance.
// La carte d'origine reste dans la page (place réservée, lecteurs d'écran) et réapparaît
// telle quelle si WebGL manque ou si le visiteur préfère moins d'animations.

// Ouverture, en secondes : le badge pend côté dos, un coup sur le cordon lance le site,
// puis il rejoint sa place en se retournant et montre enfin le portrait
const TUG = 1.45;
const SEEN = 1.75;
const FLIP = 0.12;  // après le coup
const GLIDE = 1.15;
const LIFT = 0.42;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function mountBadge(canvas, card, view, staged, words) {
    let stage = staged ? { t: 0, left: -1, wide: true, dx: 0, dy: 0 } : null, inView = false;
    let L = null, rig = null, key = "";
    let raf = 0, last = 0, near = true, fallen = false, slow = 0, ratio = 0;
    let hover = false, mouse = null, reveal = 0, press = null, eatClick = false;

    // Suit la mise en page : la carte cachée donne la position et la taille au repos
    const measure = () => {
        const r = card.getBoundingClientRect(), w = document.documentElement.clientWidth;
        let cx = r.left + r.width / 2 + window.scrollX, cy = r.top + r.height / 2 + window.scrollY;
        const next = [r.width, r.height, cx, cy, w].map(Math.round).join();
        if (next === key || !r.width) return;
        key = next;

        const { width, height } = r, scale = width / 400, slot = 27 * scale;
        let top = cy - height / 2;
        // Sur grand écran le cordon descend de derrière la barre du haut ; en colonne, d'un peu au-dessus
        const wide = window.matchMedia("(min-width: 1024px)").matches;
        const H = window.innerHeight, high = Math.max(84, (H - height) * 0.55);
        if (stage) {
            // Seul au milieu de l'écran. Sur grand écran il glissera jusqu'à sa place ;
            // en colonne sa place est plus bas : il repart vers le haut.
            Object.assign(stage, { wide, dx: wide ? w / 2 - cx : 0, dy: wide ? top - high : high + height + 80 });
            if (!wide) { cx = w / 2; top = high; cy = high + height / 2; }
        }
        const alone = stage && !wide;
        if (stage && words) {
            // "PORT" et "FOLIO" de chaque côté du badge, ou dessous s'il n'y a pas la place
            const side = wide ? w * 0.46 - width / 2 - 30 : (w - 48) / 2;
            words.dataset.side = wide;
            words.style.setProperty("--card", `${width}px`);
            words.style.setProperty("--y", `${wide ? high + height / 2 : (high + height + H) / 2 + 24}px`);
            words.style.setProperty("--f", `${wide ? side / 3.35 : side / 3.1}px`);
            if (!words.dataset.state) requestAnimationFrame(() => { words.dataset.state ||= "in"; });
        }
        const from = alone ? -20 : wide ? 20 : Math.max(top - 200, 0), offset = wide || alone ? 0 : from;
        const h = alone ? H : Math.ceil(Math.max(top + height * 1.12 + 190 - offset, stage ? H : 0));
        L = {
            w, h, cx, cy: offset - cy, home: [cx, offset - cy], scale, width, height, slot,
            slotW: 31 * scale, border: 9 * scale, radius: 24 * scale, strap: 38 * scale,
        };
        canvas.style.top = `${offset}px`;
        canvas.style.height = `${h}px`;
        canvas.style.maskImage = wide || alone ? "" : "linear-gradient(transparent 6px, #000 90px)";
        ratio = Math.min(window.devicePixelRatio || 1, 2);
        view.resize(w, h, ratio);
        view.layout(L);
        const old = rig, face = old?.face || 0;
        rig = createRig({ anchor: [cx, alone ? 20 : offset - from, 0], drop: alone ? top + 20 + slot : top - from + slot, link: 58 * scale, width, height, slot });
        rig.face = face;
        if (stage && old) rig.adopt(old);
        else if (stage) {
            rig.fall(Math.PI);
            rig.steady = 7;
            stage.t = 0;
            if (wide) rig.shift([stage.dx, stage.dy, 0]);
        } else if (!fallen) rig.fall();
        if (press) press.held = false;
    };

    // ── Pointeur ──
    const toCanvas = (e) => {
        const r = canvas.getBoundingClientRect();
        return [e.clientX - r.left, r.top - e.clientY];
    };
    // Point de l'écran ramené à la profondeur z
    const atDepth = ([x, y], z) => {
        const k = 1 - z / DEPTH;
        return [L.cx + (x - L.cx) * k, L.cy + (y - L.cy) * k, z];
    };
    const onCard = (s) => {
        const a = rig.localOf([L.cx, L.cy, DEPTH]), d = sub(rig.localOf([s[0], s[1], 0]), a);
        if (Math.abs(d[2]) < 1) return null;
        const t = -a[2] / d[2], p = [a[0] + d[0] * t, a[1] + d[1] * t, 0];
        return t > 0 && Math.abs(p[0]) < L.width / 2 && Math.abs(p[1]) < L.height / 2 ? p : null;
    };
    const onStrap = (s) => {
        let best = 0, reach = 24;
        rig.nodes.forEach((o, i) => {
            const k = 1 - o.p[2] / DEPTH;
            const d = Math.hypot(L.cx + (o.p[0] - L.cx) / k - s[0], (L.cy + (o.p[1] - L.cy) / k - s[1]) * 0.8);
            if (i > 1 && d < reach) { reach = d; best = i; }
        });
        return best;
    };
    const free = (e) => fallen && !stage && !e.target.closest?.(`.${styles.navbar}, dialog`);

    const setHover = (on, s) => {
        hover = on;
        canvas.style.pointerEvents = on || press ? "auto" : "none";
        canvas.style.cursor = press ? "grabbing" : "grab";
        rig.tilt = on
            ? [clamp((s[0] - rig.card.p[0]) / L.width, -0.5, 0.5) * -0.5, clamp((s[1] - rig.card.p[1]) / L.height, -0.5, 0.5) * -0.9]
            : [0, 0];
    };

    // Vérifié aussi à chaque image : le badge peut passer sous une souris immobile
    const checkHover = () => {
        if (press) return;
        const s = mouse && toCanvas({ clientX: mouse[0], clientY: mouse[1] });
        const on = Boolean(s && (onCard(s) || onStrap(s)));
        if (on || hover) setHover(on, s);
    };

    const grab = (s) => {
        const p = onCard(s), node = p ? 0 : onStrap(s);
        if (!p && !node) return false;
        const target = p ? rig.worldOf(p) : rig.nodes[node].p;
        press.z = target[2];
        rig.grab = p ? { local: p, target } : { node, target };
        return true;
    };

    const onMove = (e) => {
        if (!L) return;
        const s = toCanvas(e);
        if (press) {
            if (e.pointerId !== press.id) return;
            const dx = Math.abs(s[0] - press.s[0]), dy = Math.abs(s[1] - press.s[1]);
            press.moved = press.moved || Math.hypot(dx, dy) > 6;
            // Au doigt : un glissement de côté attrape le badge, un glissement vertical défile la page
            if (!press.held && press.moved && dx > dy) press.held = grab(press.s);
            if (press.held) {
                press.z += (30 - press.z) * 0.12;
                rig.grab.target = rig.limit(atDepth(s, press.z));
            }
            return;
        }
        mouse = e.pointerType === "touch" || !free(e) ? null : [e.clientX, e.clientY];
        checkHover();
    };
    const onDown = (e) => {
        if (!L || press || e.button || !free(e)) return;
        const s = toCanvas(e);
        if (!onCard(s) && !onStrap(s)) return;
        press = { id: e.pointerId, s, moved: false, held: false, z: 0 };
        if (e.pointerType === "touch") {
            // Doigt posé un instant sans bouger : le badge suit dans toutes les directions
            press.timer = setTimeout(() => { if (press && !press.moved) press.held = grab(s); }, 140);
        } else {
            press.held = grab(s);
            setHover(true, s);
        }
    };
    const onUp = (e) => {
        if (!press || e.pointerId !== press.id) return;
        clearTimeout(press.timer);
        const tap = e.type === "pointerup" && !press.moved;
        rig.grab = null;
        press = null;
        if (tap) {
            // Un simple clic retourne le badge
            rig.flip();
        }
        // Pas de clic fantôme sur un lien qui serait sous le badge
        eatClick = e.type === "pointerup";
        setTimeout(() => { eatClick = false; }, 0);
        if (e.pointerType === "touch") setHover(false);
    };
    const onClick = (e) => { if (eatClick) { e.preventDefault(); e.stopPropagation(); } };
    const onTouch = (e) => { if (press?.held && e.cancelable) e.preventDefault(); };
    const noSelect = (e) => { if (press) e.preventDefault(); };

    // ── Ouverture ──
    const playOpening = (dt) => {
        stage.t += dt;
        if (stage.wide && stage.left >= 0 && !stage.turned && stage.t > stage.left + FLIP) {
            stage.turned = true;
            rig.flip();
        }
        // Le coup : tiré vers le bas, puis lâché d'un seul coup
        if (stage.left < 0 && stage.t >= TUG && stage.t < SEEN) {
            stage.from ??= rig.worldOf([0, -L.height * 0.3, 0]);
            const pull = Math.sin(((stage.t - TUG) / (SEEN - TUG)) * Math.PI / 2) * 95 * L.scale;
            rig.grab = { local: [0, -L.height * 0.3, 0], target: stage.from };
            rig.grab.target = rig.limit([stage.from[0], stage.from[1] - pull, 20]);
        } else rig.grab = null;
        if (stage.t >= SEEN || window.scrollY > 60) opening.seen = true;
        const k = stage.left < 0 ? 0 : clamp((stage.t - stage.left) / (stage.wide ? GLIDE : LIFT), 0, 1);
        if (stage.wide) {
            const away = 1 - ease(k);
            rig.hang([stage.dx * away, stage.dy * away, 0]);
            // Le regard suit le badge, pour garder une perspective droite
            L.cx = L.home[0] + stage.dx * away;
            L.cy = L.home[1] + stage.dy * away;
        } else {
            rig.hang([0, stage.dy * k * k, 0]);
        }
        if (k < 1) return;
        const { wide } = stage;
        rig.steady = 2.6;
        stage = null;
        near = inView;
        if (wide) return;
        // En colonne : il redescendra à sa place quand on y arrive
        view.clear();
        key = "";
        rig = null;
        L = null;
        fallen = false;
    };
    const leave = () => {
        if (!stage || stage.left >= 0) return;
        if (words) words.dataset.state = "out";
        if (rig && stage.wide) rig.calm = 3;
        // Rien à l'écran encore : le badge arrivera directement à sa place
        if (rig) stage.left = stage.t;
        else { stage = null; near = inView; }
    };

    // ── Boucle, seulement quand le badge est proche de l'écran ──
    const frame = (now) => {
        const dt = clamp((now - last) / 1000, 0, 0.05);
        last = now;
        measure();
        if (stage && L) {
            opening.ready = true;
            playOpening(dt);
            if (!L) { raf = near ? requestAnimationFrame(frame) : 0; return; }
        }
        fallen = Boolean(L);
        if (fallen) {
            if (!stage) rig.calm += (1 - rig.calm) * (1 - Math.exp(-dt * 0.9));
            rig.advance(dt);
            checkHover();
            reveal += ((hover || press?.held ? 1 : 0) - reveal) * (1 - Math.exp(-dt * 5));
            view.draw(rig, reveal);
            // Machine lente : on baisse la définition plutôt que la fluidité
            slow = slow * 0.95 + (dt > 0.028 ? 0.05 : 0);
            if (slow > 0.6 && ratio > 0.8) {
                ratio *= 0.75;
                slow = 0;
                view.resize(L.w, L.h, ratio);
            }
        }
        raf = near ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => {
        if (raf || !near) return;
        last = performance.now();
        raf = requestAnimationFrame(frame);
    };
    const watcher = new IntersectionObserver(([e]) => { inView = e.isIntersecting; near = Boolean(stage) || inView; wake(); }, { rootMargin: "250px" });
    watcher.observe(card);

    const events = [
        ["pointermove", onMove], ["pointerdown", onDown], ["pointerup", onUp], ["pointercancel", onUp],
        ["click", onClick, true], ["touchmove", onTouch, { passive: false }], ["selectstart", noSelect],
    ];
    events.forEach(([type, fn, options]) => window.addEventListener(type, fn, options));

    const stop = () => {
        cancelAnimationFrame(raf);
        clearTimeout(press?.timer);
        watcher.disconnect();
        events.forEach(([type, fn, options]) => window.removeEventListener(type, fn, options));
        view.destroy();
    };
    return { stop, leave, print: view.print };
}

const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
const canAnimate = () => !prefersReducedMotion() && typeof WebGL2RenderingContext !== "undefined";

export default function Badge({ photo, intro }) {
    const canvasRef = useRef(null);
    const wordsRef = useRef(null);
    const sceneRef = useRef(null);
    const [enabled, setEnabled] = useState(canAnimate);

    useEffect(() => {
        if (!enabled) { opening.failed = true; return; }
        const canvas = canvasRef.current, giveUp = () => setEnabled(false);
        let badge = null, stopFonts = null, gone = false;

        const start = async () => {
            const img = await loadImage(photo);
            if (gone) return;
            const paint = () => ({ ...drawFront(img), back: drawBack(), strap: drawStrap() });
            const art = paint();
            await pause(0);
            const view = gone ? null : await createRenderer(canvas, art);
            if (gone) { view?.destroy(); return; }
            if (!view) { giveUp(); return; }
            badge = mountBadge(canvas, sceneRef.current.querySelector(`.${styles.portraitCard}`), view, opening.on, wordsRef.current);
            if (opening.on) opening.leave = badge.leave;
            // La police peut arriver après : les textes imprimés sont alors redessinés
            const weights = [400, 500, 600, 700, 800], ready = () => weights.every((w) => document.fonts.check(`${w} 40px Poppins`));
            const update = async () => {
                const faces = await Promise.all(weights.map((w) => document.fonts.load(`${w} 40px Poppins`))).catch(() => []);
                if (gone || !faces.some((f) => f.length) || !ready()) return;
                document.fonts.removeEventListener("loadingdone", update);
                badge.print(paint());
            };
            stopFonts = () => document.fonts.removeEventListener("loadingdone", update);
            document.fonts.addEventListener("loadingdone", update);
            update();
        };
        start().catch(giveUp);
        canvas.addEventListener("webglcontextlost", giveUp);
        return () => {
            gone = true;
            canvas.removeEventListener("webglcontextlost", giveUp);
            stopFonts?.();
            badge?.stop();
        };
    }, [enabled, photo]);

    return (
        <>
            <div ref={sceneRef} className={`${styles.badgeScene} ${enabled ? styles.badgeRope : ""}`}>
                <Avatar photo={photo} />
            </div>
            {enabled && intro && (
                <div ref={wordsRef} className={styles.intro} aria-hidden="true">
                    <span><b>Port</b></span>
                    <span><b>folio</b></span>
                </div>
            )}
            {enabled && <canvas ref={canvasRef} className={styles.badgeCanvas} aria-hidden="true" data-cursor="Tirer" data-frame="off" />}
            <span className={styles.flipHint}>
                <i className={enabled ? "fa-regular fa-hand" : "fa-solid fa-wand-magic-sparkles"}></i>
                {enabled ? "Tire sur le badge, clique pour le retourner" : "Passe la souris pour voir la vraie photo"}
            </span>
        </>
    );
}
