// Mise en page des arrêts et trajectoire des captures dans le tourbillon.
// La caméra est fixe, à l'origine, et regarde vers -z. À la profondeur L.far, une unité vaut L.unit pixels.
import { STOPS } from "./stops.js";

export const GAP = 8;              // distance entre deux arrêts
export const SCREEN = 3.2;         // largeur d'une capture

export const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ─── Matrices (rangées par colonnes) ─────────────────────────────────────────

export const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    }
    return o;
};

export const lens = (focal, aspect, near = 0.05, far = 60) => new Float32Array([
    focal / aspect, 0, 0, 0,
    0, focal, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
]);

// Pose un objet : roulis, puis tangage, puis lacet
export const pose = ({ x, y, z, yaw = 0, pitch = 0, roll = 0, size = 1, deep = size }) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), p = Math.cos(pitch), q = Math.sin(pitch), a = Math.cos(roll), b = Math.sin(roll);
    return new Float32Array([
        size * (c * a + s * b * q), size * b * p, size * (c * b * q - s * a), 0,
        size * (s * a * q - c * b), size * a * p, size * (s * b + c * a * q), 0,
        deep * s * p, -deep * q, deep * c * p, 0,
        x, y, z, 1,
    ]);
};

// ─── Mise en page : la capture prend toute la place possible, sans jamais être coupée ─

export function arrange(W, H, nav) {
    const tall = W < H * 0.95, foot = 58, free = H - nav - foot;
    const edge = tall ? 16 : clamp(W * 0.036, 24, 72), gap = clamp(W * 0.03, 24, 56);
    // La place des captures, en pixels entiers : l'image tombe pile sur la grille de l'écran
    const shot = Math.round(tall ? Math.min(W - edge * 2, free * 0.62) : Math.min(W * 0.595, ((free - 24) * 1433) / 806));
    const unit = shot / SCREEN, high = H / unit, far = clamp(high / 2 / 0.31, 3.6, 5.4);
    return { W, H, nav, free, tall, edge, gap, shot, unit, far, focal: far / (high / 2) };
}

// Largeur d'une capture : toute la place, sans dépasser de l'écran ni trop agrandir une petite image
const shotOf = (L, [w, h]) => {
    const room = L.tall ? L.shot : ((L.free - 24) * w) / h, real = w / (window.devicePixelRatio || 1);
    return Math.round(Math.min(L.shot, room, Math.max(real, L.shot * 0.85)));
};

// s = 1 : texte à gauche, capture à droite. s = -1 : l'inverse.
// sizes : encombrement des lettres. heights : hauteur des textes, en pixels.
export function build(L, sizes, heights) {
    const X = (px) => (px - L.W / 2) / L.unit, Y = (py) => (L.H / 2 - py) / L.unit;
    return STOPS.map((stop, i) => {
        const s = L.tall || i % 2 ? 1 : -1, n = sizes[i], at = { s };
        const w = stop.page ? shotOf(L, stop.page.size) : 0, h = stop.page ? Math.round((w * stop.page.size[1]) / stop.page.size[0]) : 0, side = Math.round((L.shot - w) / 2);
        const wide = widthOf(L, stop);
        let left, top, cap;
        if (!stop.page) {
            const k = Math.min((L.H * 0.23) / n.cap, (L.W * (L.tall ? 0.88 : 0.6)) / n.wide);
            cap = n.cap * k;
            left = (L.W - wide) / 2;
            top = L.nav + (L.free - cap - 30 - heights[i]) / 2;
            at.number = letterbox(n, k, L.W / 2 - (n.wide * k) / 2, top);
            at.caption = { x: Math.round(left), y: Math.round(top + cap + 30) };
        } else {
            const k = Math.min((L.tall ? 42 : clamp(L.free * 0.12, 52, 92)) / n.cap, wide / n.wide);
            cap = n.cap * k;
            if (L.tall) {
                const rest = Math.max(L.free - cap - h - heights[i], 0), pad = Math.min(rest / 4, 22);
                left = L.edge;
                top = L.nav + Math.max((L.free - cap - h - heights[i] - pad * 2) / 2, 8);
                at.screen = { left: left + side, top: Math.round(top + cap + pad) };
                at.caption = { x: left, y: Math.round(at.screen.top + h + pad) };
            } else {
                left = s > 0 ? L.edge : L.edge + L.shot + L.gap;
                top = L.nav + (L.free - cap - 18 - heights[i]) * 0.27;     // un peu haut : les outils passent dessous
                at.screen = { left: Math.round(s > 0 ? L.W - L.edge - L.shot : L.edge) + side, top: Math.round(L.nav + (L.free - h) / 2) };
                at.caption = { x: Math.round(left), y: Math.round(top + cap + 18) };
            }
            at.number = letterbox(n, k, left, top);
            Object.assign(at.screen, { width: w, height: h, hw: w / L.unit / 2, hh: h / L.unit / 2, x: X(at.screen.left + w / 2), y: Y(at.screen.top + h / 2) });
        }
        // Zone de texte à garder calme, dans le repère de WebGL (centre, demi-tailles)
        const zone = [at.caption.x, top, at.caption.x + wide, at.caption.y + heights[i]];
        if (!stop.page) { zone[0] = Math.min(zone[0], at.number.left); zone[2] = L.W - zone[0]; }
        if (stop.page && L.tall) zone[1] = at.caption.y;
        at.quiet = [(zone[0] + zone[2]) / L.W - 1, 1 - (zone[1] + zone[3]) / L.H, (zone[2] - zone[0]) / L.W, (zone[3] - zone[1]) / L.H];
        at.still = at.screen
            ? [(at.screen.left * 2 + w) / L.W - 1, 1 - (at.screen.top * 2 + h) / L.H, w / L.W, h / L.H]
            : [0, 1 - (top * 2 + cap) / L.H, 1 - (at.number.left * 2) / L.W, cap / L.H];
        // Les outils tournent dans l'air autour du texte, à côté de la capture
        const small = L.tall ? 34 : stop.page ? 46 : 60, around = stop.page && !L.tall
            ? [left + wide / 2, wide / 2 + L.edge * 0.6, L.free / 2 - 27]
            : [L.W / 2, L.tall ? L.W / 2 - 14 : L.W * 0.43, L.free / 2 - (L.tall ? 26 : 56)];
        at.ring = { x: X(around[0]), y: Y(L.nav + L.free / 2), a: around[1] / L.unit, b: around[2] / L.unit, size: small / L.unit };
        // Les graphiques en volume : un à côté du grand chiffre, deux grands de part et d'autre d'un titre
        const place = (px, py, size) => ({ x: X(px), y: Y(py), size: size / 2 / L.unit });
        if (stop.page) {
            const start = left + n.wide * (cap / n.cap), room = left + wide - start - 14, size = Math.min(room * 0.72, cap * (L.tall ? 1.25 : 1.35));
            at.charts = room > 50 ? [place(start + 14 + Math.min(room / 2, size * 0.95), top + cap * 0.52, size)] : [];
        } else {
            const size = L.tall ? 84 : clamp(L.H * 0.2, 96, 190), low = at.caption.y + heights[i];
            const x = L.tall ? L.W * 0.26 : Math.max((L.W - wide) / 4, size * 0.7), y = L.tall ? Math.min(low + size * 0.9, L.nav + L.free - size * 0.8) : at.caption.y + Math.min(heights[i], size) / 2 + 10;
            at.charts = [place(x, y, size), place(L.W - x, y, size)];
        }
        return at;
    });
    function letterbox(n, k, left, top) {
        return {
            left, x: X(left + (n.width / 2 - n.pad) * k), y: Y(top + (n.height / 2 - n.pad) * k),
            hw: (n.width * k) / 2 / L.unit, hh: (n.height * k) / 2 / L.unit, deep: clamp((n.cap * k) / L.unit, 0.2, 0.62) * 0.55,
        };
    }
}

// Place d'une icône d'outil. Elle arrive en spirale avec sa capture, tourne autour du texte, puis s'envole.
export function orbit({ x, y, a, b, size }, turn, d, L, bend) {
    const away = Math.abs(d), angle = turn + d * 3.2, wide = 1 + (d < 0 ? 0.5 : 2.2) * away;
    // Un rectangle aux coins très ronds : l'icône longe le texte sans jamais passer dessus
    const c = Math.cos(angle), s = Math.sin(angle), hug = (c ** 6 + s ** 6) ** (-1 / 6), cos = c * hug, sin = s * hug;
    const z = L.far + 0.25 + 0.3 * sin * cos + (d < 0 ? GAP * 0.8 : -GAP * 0.4) * away, q = Math.max(z - L.far, 0);
    const home = 1 - smooth(0, 0.7, d < 0 ? away : 0);
    return { x: x * home + bend[0] * q * q * 0.004 + a * wide * cos, y: y * home + bend[1] * q * q * 0.004 + b * wide * sin, z: -z, size };
}

// Largeur du texte d'un arrêt, en pixels
export const widthOf = (L, stop) => (L.tall ? L.W - L.edge * 2 : stop.page ? Math.round(Math.min(L.W - L.shot - L.edge * 2 - L.gap, 480)) : 640);

// Place d'une capture. d = 0 : devant nous, bien droite. d < 0 : elle arrive du fond en tournant avec le tourbillon.
// d > 0 : elle passe à côté de nous.
export function flight(at, d, L, bend) {
    const { x, y } = at.screen, side = L.tall ? 0.45 : 1;
    if (d >= 0) {
        const e = smooth(0, 0.6, d);
        return { x: x + at.s * 1.5 * e * side, y: y + 0.35 * e, z: -L.far + GAP * 0.42 * d, yaw: -at.s * 1.1 * e, pitch: 0.12 * e, roll: at.s * 0.3 * e };
    }
    const a = -d, e = smooth(0, 0.62, a), z = L.far + GAP * a, q = z - L.far;
    const turn = (at.s > 0 ? 0.35 : Math.PI + 0.35) - a * 2.5, reach = (L.tall ? 1.4 : 2.2) * (1 + 0.55 * Math.max(a - 0.5, 0));
    const cos = Math.cos(turn), sin = Math.sin(turn);
    return {
        x: mix(x, bend[0] * q * q * 0.004 + reach * cos, e), y: mix(y, bend[1] * q * q * 0.004 + reach * 0.62 * sin, e), z: -z,
        yaw: -0.62 * cos * e, pitch: 0.34 * sin * e, roll: -0.3 * sin * e, size: mix(1, 0.86, e),
    };
}
