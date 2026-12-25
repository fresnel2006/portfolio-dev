import { LAND, PLACES } from "./country.js";
import { clamp } from "../motion.js";

// Les mêmes points racontent les trois missions du stage :
// 0 : la carte et les trajets entre villes, 1 : les articles rangés en colonnes, 2 : les événements, ville par ville, puis les trajets.

const CITIES = [
    ["Abidjan", 74.2, 82.7], ["Yamoussoukro", 54.7, 59.5], ["Bouaké", 58.6, 45.9], ["Korhogo", 49.2, 18.3],
    ["San-Pédro", 33.4, 91.9], ["Man", 19.2, 50.3], ["Daloa", 36.4, 58.6], ["Odienné", 18.9, 17.5],
    ["Bondoukou", 93.4, 40.5], ["Abengourou", 82.5, 60.9], ["Gagnoa", 44.2, 70.3],
];
const ROADS = [[0, 1], [1, 2], [2, 3], [0, 4], [1, 6], [6, 5], [3, 7], [2, 8], [0, 9], [9, 8], [6, 10], [10, 4], [0, 10], [5, 7]];
const COLUMNS = 7;
const SCAN = 2.6; // durée du balayage du pays (s)
const COLORS = ["rgba(16, 185, 129, 0.5)", "#10b981", "#a7f3d0", "#f87171"];

const curve = ([a, b], t) => {
    const [, ax, ay] = CITIES[a], [, bx, by] = CITIES[b], u = 1 - t;
    const mx = (ax + bx) / 2 - (by - ay) * 0.16, my = (ay + by) / 2 + (bx - ax) * 0.16;
    return [u * u * ax + 2 * u * t * mx + t * t * bx, u * u * ay + 2 * u * t * my + t * t * by];
};

export function createMap(canvas, still) {
    const ctx = canvas.getContext("2d");
    let W = 0, k = 1, ox = 0, raf = 0, last = 0, since = 0, mode = 0, mouse = null, visible = false;

    const source = [...LAND.map(([x, y]) => [x, y, 0]), ...PLACES];
    // Chaque point a sa case dans le tableau ; l'ordre est mélangé pour que les trajets se croisent
    const order = source.map((_, i) => i).sort(() => Math.random() - 0.5);
    const rows = Math.ceil(source.length / (COLUMNS * 5));
    const dots = source.map(([x, y, density], i) => {
        const n = order[i], col = n % COLUMNS, cell = Math.floor(n / COLUMNS);
        return {
            x, y, home: [x, y],
            mess: [50 + (Math.random() - 0.5) * 104, 50 + (Math.random() - 0.5) * 98],
            table: [3 + col * 14.4 + (cell % 5) * 2, 6 + (Math.floor(cell / 5) / rows) * 88],
            kind: density ? (density > 1 ? 2 : 1) : 0,
            size: density ? 1.1 + density * 0.6 : 1.3,
            dirty: Math.random() < 0.14,
            pace: 3 + Math.random() * 4,
        };
    });
    const travellers = Array.from({ length: 34 }, () => ({ road: Math.floor(Math.random() * ROADS.length), t: Math.random(), back: Math.random() < 0.5, speed: 0.16 + Math.random() * 0.16 }));

    const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w) return;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        W = w;
        k = (Math.min(w, h) - 16) / 100;
        ox = (w - k * 100) / 2;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (still) draw(0);
    };
    const px = (x) => ox + x * k, py = (y) => 8 + y * k;

    const label = (i, alpha) => {
        const [name, x, y] = CITIES[i], left = px(x) + 90 > W;
        if (name === "Abengourou" && k < 4.6) return; // trop près de Yamoussoukro sur petit écran
        ctx.globalAlpha = alpha;
        ctx.font = `${i ? 500 : 700} ${i ? 12 : 14}px Poppins, sans-serif`;
        ctx.textAlign = left ? "right" : "left";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#0b0b0b";
        ctx.strokeText(name, px(x) + (left ? -10 : 10), py(y) + 4);
        ctx.fillStyle = i ? "#d4d4d4" : "#fff";
        ctx.fillText(name, px(x) + (left ? -10 : 10), py(y) + 4);
        ctx.globalAlpha = 1;
    };
    const ring = (i, r, alpha) => {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = mode === 2 ? "#60a5fa" : "#fff";
        ctx.beginPath();
        ctx.arc(px(CITIES[i][1]), py(CITIES[i][2]), r, 0, 7);
        ctx.stroke();
        ctx.globalAlpha = 1;
    };

    const drawDots = (dt) => {
        const scan = mode === 2 ? (since / SCAN) * 112 - 6 : -99;
        const batches = COLORS.map(() => new Path2D());
        for (const d of dots) {
            const sorted = mode === 1 && since > 0.75 + d.table[1] * 0.008;
            let [tx, ty] = mode === 1 ? (sorted ? d.table : d.mess) : d.home;
            // Les points s'écartent doucement sous la souris
            if (mouse) {
                const dx = tx - mouse[0], dy = ty - mouse[1], l = Math.hypot(dx, dy);
                if (l < 11 && l > 0) { tx += (dx / l) * (11 - l) * 0.55; ty += (dy / l) * (11 - l) * 0.55; }
            }
            const f = still ? 1 : 1 - Math.exp(-dt * d.pace);
            d.x += (tx - d.x) * f;
            d.y += (ty - d.y) * f;
            const lit = Math.abs(d.home[1] - scan) < 3.5;
            const kind = mode === 1 && d.dirty && !sorted ? 3 : lit ? 2 : mode === 1 && sorted ? Math.max(d.kind, 1) : d.kind;
            const r = d.size * (lit ? 1.6 : 1) * Math.min(1, k / 5 + 0.15), x = px(d.x), y = py(d.y);
            batches[kind].moveTo(x + r, y);
            batches[kind].arc(x, y, r, 0, 7);
        }
        batches.forEach((path, i) => { ctx.fillStyle = COLORS[i]; ctx.fill(path); });
        if (scan > -6 && scan < 106) {
            const g = ctx.createLinearGradient(px(0), 0, px(100), 0);
            g.addColorStop(0, "rgba(96, 165, 250, 0)");
            g.addColorStop(0.5, "rgba(96, 165, 250, 0.9)");
            g.addColorStop(1, "rgba(96, 165, 250, 0)");
            ctx.fillStyle = g;
            ctx.fillRect(px(0), py(scan), k * 100, 1.5);
        }
    };

    const drawRoads = (dt, alpha) => {
        ctx.lineWidth = 1;
        ctx.strokeStyle = "#60a5fa";
        ctx.globalAlpha = 0.28 * alpha;
        for (const road of ROADS) {
            ctx.beginPath();
            for (let i = 0; i <= 16; i++) { const [x, y] = curve(road, i / 16); ctx.lineTo(px(x), py(y)); }
            ctx.stroke();
        }
        ctx.lineCap = "round";
        for (const c of travellers) {
            c.t += c.speed * dt;
            if (c.t > 1) { c.t = 0; c.road = Math.floor(Math.random() * ROADS.length); c.back = Math.random() < 0.5; }
            // Une traînée courte, plus claire à l'avant
            for (let i = 0; i < 6; i++) {
                const t = clamp(c.t - i * 0.022, 0, 1), next = clamp(c.t - (i + 1) * 0.022, 0, 1);
                const [x1, y1] = curve(ROADS[c.road], c.back ? 1 - t : t), [x2, y2] = curve(ROADS[c.road], c.back ? 1 - next : next);
                ctx.globalAlpha = alpha * (1 - i / 6) * Math.min(1, (1 - c.t) * 8);
                ctx.strokeStyle = i ? "#60a5fa" : "#fff";
                ctx.lineWidth = 2.6 - i * 0.3;
                ctx.beginPath();
                ctx.moveTo(px(x1), py(y1));
                ctx.lineTo(px(x2), py(y2));
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;
    };

    const draw = (dt) => {
        ctx.clearRect(0, 0, W, canvas.clientHeight);
        drawDots(dt);
        if (mode === 0) {
            const alpha = still ? 1 : clamp((since - 0.5) / 0.7, 0, 1);
            drawRoads(dt, alpha);
            CITIES.forEach((_, i) => { if (i < 6) { label(i, alpha); ring(i, i ? 3.5 : 5.5, alpha); } });
        } else if (mode === 2) {
            const flows = still ? 1 : clamp((since - SCAN) / 0.7, 0, 1);
            if (flows) drawRoads(dt, flows);
            CITIES.forEach(([, , y], i) => {
                // La ville sort au passage de la ligne
                const t = still ? 9 : since - ((y + 6) / 112) * SCAN;
                if (t < 0) return;
                label(i, clamp(t * 4, 0, 1));
                ring(i, 3.5, 1);
                if (t < 1) ring(i, 4 + t * 22, 1 - t);
            });
        }
    };

    const frame = (now) => {
        const dt = clamp((now - last) / 1000, 0, 0.05);
        last = now;
        since += dt;
        draw(dt);
        raf = visible ? requestAnimationFrame(frame) : 0;
    };

    const onMove = (e) => {
        const r = canvas.getBoundingClientRect();
        mouse = e.pointerType === "mouse" ? [(e.clientX - r.left - ox) / k, (e.clientY - r.top - 8) / k] : null;
    };
    const onLeave = () => { mouse = null; };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);

    return {
        show(next) {
            mode = next;
            since = 0;
            if (still && W) draw(0);
        },
        run(on) {
            visible = on;
            if (still || !on || raf) return;
            last = performance.now();
            raf = requestAnimationFrame(frame);
        },
        destroy() {
            visible = false;
            cancelAnimationFrame(raf);
            sizes.disconnect();
            canvas.removeEventListener("pointermove", onMove);
            canvas.removeEventListener("pointerleave", onLeave);
        },
    };
}
