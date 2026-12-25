// Du code à l'application, en 3D : les lignes d'un projet s'écrivent, traversent l'anneau une par une, en ressortent sous la forme
// des fonctions de l'application, se posent sur l'écran de l'appareil, puis l'écran s'allume. Lignes et captures sont les vraies.
// WebGL2, sans bibliothèque.
import { clamp, lens, mix, mul, pose, smooth } from "../voyage/camera.js";
import { glyph, inflate, signs } from "../voyage/relief.js";
import { SOLID_F, SOLID_V } from "../voyage/shaders.js";
import { createPace, createTools, fit, wait } from "../webgl.js";
import { createFilm } from "./film.js";
import { chamfer, crowd, slab, strip, torus } from "./forms.js";
import { createPages, HIGH, LONG } from "./pages.js";
import * as S from "./shaders.js";

const SIGNS = "{}[]()<>/;=01";                            // l'anneau n'en laisse sortir que les deux derniers
const START = 2, STAGGER = 0.9, NEAR = 0.75, SETTLE = 1;  // secondes : premier départ, écart, approche, pose sur l'écran
const READ = 0.8, SCAN = 1.2, HOLD = 3.2, FLIP = 1;       // lecture des fonctions, allumage, lecture de l'application, changement d'appareil
const PATIENCE = 6;                                       // attente maximale d'une capture
const DIST = 9.5, YAW = -0.42, PITCH = 0.1;               // de l'oeil à l'anneau, et l'angle de vue
const LIFT = 0.4;                                         // des fonctions à l'écran où elles se posent
const BLOCKS = 40, TICKS = 180, SPARKS = 240;

// Part de a à la vitesse va, arrive en b à la vitesse vb, T secondes plus tard
const glide = (a, va, b, vb, T, u) => {
    const v = u * u, w = v * u;
    return (2 * w - 3 * v + 1) * a + (w - 2 * v + u) * T * va + (3 * v - 2 * w) * b + (w - v) * T * vb;
};
// Pareil depuis l'arrêt. Quand la vitesse d'arrivée est grande pour le chemin à faire, on attend puis on s'élance, sans reculer.
const rush = (a, b, v, T, u) => { const k = (v * T) / (b - a); return k > 3 ? a + (b - a) * u ** k : glide(a, 0, b, v, T, u); };
// L'inverse d'une pose qui ne change pas les tailles
const undo = (M) => {
    const o = new Float32Array(16);
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) o[c * 4 + r] = M[r * 4 + c];
        o[12 + r] = -(M[r * 4] * M[12] + M[r * 4 + 1] * M[13] + M[r * 4 + 2] * M[14]);
    }
    o[15] = 1;
    return o;
};
// Une zone de la page dans le repère de WebGL : centre, demi-tailles
const shade = (W, H, r) => [(r.x * 2 + r.w) / W - 1, 1 - (r.y * 2 + r.h) / H, r.w / W, r.h / H];
const between = (a, b, f) => Object.fromEntries(Object.keys(a).map((key) => [key, Array.isArray(a[key]) ? a[key].map((v, i) => mix(v, b[key][i], f)) : mix(a[key], b[key], f)]));

export async function createChain({ canvas, stage, top, bottom, onProgress, onPhase, onCycle, isDead }) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 absent");
    // Sur une connexion lente la police arrive après : les textes sont alors redessinés
    const hasFont = async () => (await document.fonts.load("600 60px Poppins").catch(() => [])).length > 0;
    let lettered = await Promise.race([hasFont(), wait(1200)]) === true;

    const { program, ready, idle, attributes, mesh: shape, texture, sharpen } = createTools(gl);
    const finish = {}, film = createFilm(gl, finish), pace = createPace(() => resize()), size = fit(canvas, stage);
    if (size) film.size(size.w, size.h);
    const grains = ["aP", "aSeed", "aLane"], box = ["aCorner", "aDir", "aRow"], full = (frag) => program(S.FULL_V, frag);
    const haze = program(S.HAZE_V, S.HAZE_F, ["aP"]), tile = program(S.TILE_V, S.TILE_F, box), device = program(S.DEVICE_V, S.DEVICE_F, box);
    const hoop = program(S.HOOP_V, S.HOOP_F, ["aP", "aN", "aUv"]), block = program(S.BLOCK_V, S.BLOCK_F, ["aP", "aN"]), picture = program(S.PICTURE_V, S.PICTURE_F, ["aP"]);
    const dial = program(S.DIAL_V, S.DIAL_F, ["aP"]), veil = program(S.VEIL_V, S.VEIL_F, ["aP"]), solid = program(SOLID_V, SOLID_F, ["aP", "aN", "aUv"]);
    const ribbon = program(S.RIBBON_V, S.RIBBON_F, grains), dust = program(S.DUST_V, S.DUST_F, ["aSeed", "aLane"]);
    const digit = program(S.DIGIT_V, S.DIGIT_F, grains), spark = program(S.SPARK_V, S.RIBBON_F, ["aP", "aSeed"]);
    Object.assign(finish, { bright: full(S.BRIGHT_F), down: full(S.DOWN_F), up: full(S.UP_F), rays: full(S.RAYS_F), final: full(S.FINAL_F) });
    if (!(await ready([haze, tile, device, hoop, block, picture, dial, veil, solid, ribbon, dust, digit, spark, ...Object.values(finish)], isDead))) return null;

    // Une forme, et si besoin une foule d'exemplaires
    const mesh = ([verts, layout, index], crew, kinds = [4, 2]) => {
        const made = shape(verts, layout, index);
        if (!crew) return made;
        gl.bindVertexArray(made.vao);
        attributes(crew, kinds, layout.length, 1);
        gl.bindVertexArray(null);
        return { ...made, crew: crew.length / kinds.reduce((a, b) => a + b) };
    };
    const figures = texture(signs(SIGNS)), dark = texture(new ImageData(1, 1)), pages = createPages(gl, { texture, sharpen });

    const refit = async () => {
        if (lettered || dead || !(await hasFont()) || lettered || dead) return;
        lettered = true;
        const clean = pages.forget();
        for (const group of [set, leaving]) if (group) group.page = pages.sheet(group.project);
        resize();
        clean();
    };

    const icons = new Map();
    async function loadIcon(cls) {
        if (icons.has(cls)) return;
        const it = { on: 0 };
        icons.set(cls, it);
        try {
            const cut = await glyph(cls);
            const map = texture(cut), { verts, index, ratio } = await inflate(cut);
            if (!dead) Object.assign(it, { map, ratio, solid: mesh([verts, [3, 3, 2], index]) });
        } catch { /* l'anneau reste sans icône */ }
    }

    // ── État ─────────────────────────────────────────────────────────────────

    let L = null, dead = false, visible = false, raf = 0, last = 0, clock = 0, fade = 0, open = 0;
    let set = null, leaving = null, asked = null, after = null, lead = 0, swing = 0, pulse = 0, kick = 0, beat = 0, calm = 0, end = 4.5, since = 9, phase = -1;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0, push: 0, force: 0, at: [0, 0] };
    const burst = new Float32Array([9, 9, 9]);

    // ── Mise en page : la scène se glisse entre les textes de la page ────────

    function measure() {
        const { W, H, w, h, dpr } = fit(canvas, stage, pace.scale) ?? {};
        if (!W) return;
        film.size(w, h);
        const frame = stage.getBoundingClientRect(), rect = (el) => {
            const r = el.getBoundingClientRect(), x = r.left - frame.left, y = r.top - frame.top;
            return { x, y, w: r.width, h: r.height, right: x + r.width, bottom: y + r.height };
        };
        const [head, text] = [...top.children].map(rect), steps = rect(bottom), from = rect(top).bottom, to = steps.y - 10;
        const tall = W < H * 0.95, room = to - from, edge = head.x;
        const unit = tall ? Math.min(W / 3.9, room / 4.7) : Math.min(W / 11.6, (to - head.bottom - 8) / 2.5);
        const cx = tall ? W / 2 : Math.min(W * 0.47, W * 0.6 - edge - unit * 1.15), cy = tall ? from + room * 0.36 + unit * 0.62 : to - unit * 1.5;
        const yaw = tall ? 0 : YAW, pitch = tall ? 0.42 : PITCH, back = undo(pose({ x: 0, y: 0, z: -DIST, yaw, pitch }));
        // D'une longueur sur l'écran à la scène, à une profondeur donnée. Puis la place d'un point sur l'axe de l'anneau, et devant ou derrière lui.
        const long = (px, z) => (px * -z) / (unit * DIST), spot = (px, z) => { const x = long(px - cx, z); return [back[0] * x + back[8] * z + back[12], back[2] * x + back[10] * z + back[14]]; };
        const span = tall ? [-3.6, 4.5] : [-9.5, spot(W - edge, -DIST + 0.8)[0]], radius = tall ? 1.4 : 1.12;
        // Les textes de la page : la scène baisse d'un ton derrière eux
        const quiet = (tall ? [{ ...head, h: text.bottom - head.y }, steps] : [head, text]).flatMap((r) => shade(W, H, r));
        L = {
            W, H, w, h, tall, unit, dpr, yaw, pitch, back, long, head, text, from, to, room, edge, cx, cy, span, quiet, radius,
            focal: (unit * DIST) / (H / 2), shift: [(cx / W) * 2 - 1, 1 - (cy / H) * 2], axis: tall ? [0, -1, 0] : [1, 0, 0], cross: tall ? 0.35 : 0.7,
            // Le chemin d'une ligne vers l'anneau, bien en face de nous, puis celui de la fonction qui en sort : elle suit l'axe et vient vers nous
            into: tall ? [0, -1] : [1, 0], out: tall ? [0, -1, 0] : [Math.cos(yaw), 0, -Math.sin(yaw)],
            // Du repère du courant (s, largeur, profondeur) à celui de la scène
            basis: new Float32Array(tall ? [0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
            lanes: tall ? [1.5, -0.55, 0.14] : [1.06, spot(W * 0.8, -DIST + 0.8)[1] - 0.45, 0.07], speed: (tall ? 0.7 : 1.15) / (span[1] - span[0]),
            icon: tall ? { x: 1.45, y: -0.62, z: 0.6 } : { x: (clamp(cx, head.right + unit * 0.45, text.x - unit * 0.45) - cx) / unit, y: radius * 1.42 + 0.4, z: 0 },
        };
    }

    // La place des lignes de code et de l'appareil d'un projet. L'appareil a deux places : posé derrière les fonctions, puis devant pour montrer l'application.
    function arrange({ page, shot, n }) {
        const { W, H, unit, tall, long, head, text, from, to, room, edge, cx, cy, span, back } = L, { phone, ratio } = shot, rim = phone ? 0.045 : 0.014;
        const X = (px, z) => long(px - cx, z), Y = (py, z) => long(cy - py, z), up = (y0, y1, step) => Array.from({ length: n }, (_, i) => (y0 + y1) / 2 + (i - (n - 1) / 2) * step);

        // Le code : des lignes bien alignées à gauche, toutes à la même taille
        const z = -DIST - 0.6, [x0, y0, x1, y1] = tall ? [14, from + 4, W - 14, from + room * 0.36] : [edge, head.bottom + 14, cx - unit, to - 2];
        const most = Math.max(...page.lines.map(({ raw }) => raw.half)), size = Math.min(long(x1 - x0, z) / most / 2, (long(y1 - y0, z) / n / HIGH) * 0.86, 1.35);
        const step = Math.min((y1 - y0) / n, (HIGH * size * 1.42) / long(1, z)), left = tall ? -most * size : X(x0, z);
        const rowsAt = up(y0, y1, step), wide = (most * size * 2) / long(1, z), code = { z, size, left, y: rowsAt.map((py) => Y(py, z)), yaw: tall ? 0 : 0.14 };
        const quiet = shade(W, H, { x: tall ? (W - wide) / 2 : x0, y: rowsAt[0] - step / 2, w: wide, h: step * n });

        // L'appareil : le plus grand possible dans la place laissée, à la hauteur de l'anneau
        const place = (px0, py0, px1, py1, turn) => {
            const wide = Math.min((px1 - px0) / (1 + 2 * rim), (py1 - py0) / (1 / ratio + 2 * rim)), h = wide / ratio, ow = wide * (1 + 2 * rim), oh = h + wide * 2 * rim;
            const px = tall ? W / 2 : phone ? px1 - ow / 2 : clamp((text.x + px1) / 2, px0 + ow / 2, px1 - ow / 2), py = clamp(turn.at ?? cy, py0 + oh / 2, py1 - oh / 2), z = -DIST + turn.z, k = turn.k ?? 1;
            const hw = long((wide / 2) * k, z), hh = hw / ratio, first = py - h / 2;
            // Les fonctions, de haut en bas : elles remplissent la page d'un site, et dépassent d'un écran de téléphone
            const v0 = turn.whole ? 0.03 : phone ? Math.max(0.1, tall ? 0 : (text.bottom + 24 - first) / h) : 0.13, pitch = (0.965 - v0) / n, same = page.lines[0].made.half;
            const most = turn.whole ? long(W - 44, z) / 2 : phone ? Math.min(hw * 1.5, long(W - 28, z) / 2) : hw * 0.9, size = Math.min((pitch * hh * 2 * 0.76) / HIGH, most / same, 1.1);
            const half = turn.whole || phone ? same : clamp(most / size, same, LONG);
            return {
                x: X(px, z), y: Y(py, z), z, yaw: turn.yaw, pitch: turn.pitch ?? 0, hw,
                // En avant de l'écran, elles paraîtraient décalées : elles sont recentrées d'autant
                rowSize: size, rowHalf: half, rowX: (turn.whole || tall ? 0 : phone ? hw + 0.05 - half * size : -most + half * size) + LIFT * (X(px, z) / z - Math.tan(turn.yaw)), rows: Array.from({ length: n }, (_, i) => hh * (1 - 2 * (v0 + (i + 0.5) * pitch))),
            };
        };
        if (tall) {
            const dock = place(14, cy + unit * 0.98, W - 14, to, { z: 0.6, yaw: -0.1, pitch: -0.12, whole: true, at: H });
            return { code, quiet, dock, front: place(14, from + 2, W - 14, to - 2, { z: 2.6, yaw: 0, at: from + room / 2 }), end: span[1] };
        }
        const zone = phone ? [text.right + 40, head.y - 4, W - edge, to] : [W * 0.6 - edge, text.bottom + 16, W - edge, to], dock = place(...zone, { z: 0.8, yaw: -0.3, pitch: 0.03, k: 0.92 });
        return { code, quiet, dock, front: place(...zone, { z: 1.4, yaw: -0.07 }), end: back[0] * dock.x + back[8] * dock.z + back[12] + 0.9 };
    }

    function resize() {
        measure();
        for (const group of [set, leaving]) if (group && L) group.look = arrange(group);
    }
    resize();
    await idle(8);

    // ── Formes ───────────────────────────────────────────────────────────────

    const phone = window.innerWidth < 700, square = [[-1, -1, 1, -1, -1, 1, 1, 1], [2]];
    const plaque = mesh(slab()), flat = mesh(square), ring = mesh(torus(1, 0.07)), jaw = mesh(chamfer());
    const arcs = [[1.33, 0.006, 0.3, 2.1, 0.42], [1.33, 0.006, 3.5, 5.3, 0.42]].map(([r, thin, a, b, turn]) => ({ ...mesh(torus(r, thin, a, b, 60, 6)), turn }));
    await idle(8);
    const threads = mesh(strip(13), crowd(phone ? 560 : 1200, 13, 3)), motes = mesh([crowd(phone ? 900 : 1700, 13, 3), [4, 2]]);
    const sheet = mesh(square, crowd(phone ? 120 : 420, phone ? 9 : 13, 1, Math.round((L.span[1] - L.span[0]) / 0.34)));
    const gerbe = mesh(strip(1), Array.from({ length: SPARKS * 4 }, Math.random), [4]);
    await idle(8);
    if (isDead()) return null;

    // ── Le déroulé d'un projet ───────────────────────────────────────────────

    const landing = (i) => START + i * STAGGER + NEAR + L.cross + SETTLE;          // la fonction i est posée
    const scanAt = (n) => landing(n - 1) + READ, lengthOf = (n) => scanAt(n) + SCAN + HOLD;

    function begin(project) {
        // Un appareil qui n'a pas fini de se retourner continue
        if (set && (!leaving || leaving.gone > FLIP / 2)) leaving = { ...set, gone: 0 };
        measure();
        const page = pages.sheet(project);
        set = { project, page, shot: pages.shot(project), n: page.lines.length, t: 0, late: 0, drawn: 0, first: !leaving, sent: false };
        set.look = arrange(set);
        loadIcon(project.tool);
    }

    const lit = ({ shot, t, n }) => Boolean(shot.map) && !shot.gone && t > scanAt(n);
    // Où en est la lumière qui balaie l'écran, de haut en bas. Avant elle, le plan ; après elle, l'application.
    const scanOf = (group) => (lit(group) ? mix(-0.06, 1.2, smooth(0, 1, (group.t - scanAt(group.n)) / SCAN)) : -1);
    const stand = ({ look, shot, t, n }) => between(look.dock, look.front, shot.broken ? 0 : smooth(-0.7, 0.35, t - scanAt(n)));

    // L'appareil du projet, ou celui d'avant tant qu'il ne s'est pas retourné
    function deviceNow() {
        const e = leaving ? smooth(0, 1, leaving.gone / FLIP) : set.first ? 0.5 + 0.5 * smooth(0, 0.8, set.t) : 1, old = Boolean(leaving) && e < 0.5, group = old ? leaving : set;
        const to = stand(set), from = leaving ? stand(leaving) : to, hh = mix(from.hw / (leaving ?? set).shot.ratio, to.hw / set.shot.ratio, e), { shot } = group;
        const put = pose({
            x: mix(from.x, to.x, e), y: mix(from.y, to.y, e) + 0.03 * Math.sin(clock * 0.8), z: mix(from.z, to.z, e) + 0.7 * Math.sin(Math.PI * e),
            yaw: mix(from.yaw, to.yaw, e) + (old ? e : e - 1) * Math.PI, pitch: mix(from.pitch, to.pitch, e),
        });
        return { put, hw: hh * shot.ratio, hh, shot, scan: scanOf(group), drawn: group.drawn, rim: hh * shot.ratio * (shot.phone ? 0.09 : 0.028), thick: shot.phone ? 0.075 : 0.05 };
    }

    // Les plaques d'un projet au temps t : une ligne s'écrit, file dans l'anneau, et la fonction qui en sort va se poser sur l'écran
    function tilesOf(group) {
        const { t, page, look, gone } = group, { map } = page, out = gone === undefined ? 1 : 1 - clamp(gone / 0.35), list = [];
        if (!out) return list;
        const { code } = look, now = stand(group), desk = pose(now), high = now.hw / group.shot.ratio, scan = scanOf(group), [ax, ay] = L.into, [ox, oy, oz] = L.out;
        page.lines.forEach(({ raw, made }, i) => {
            const go = t - START - i * STAGGER, near = clamp(go / NEAR), pass = clamp((go - NEAR) / L.cross), land = clamp((go - NEAR - L.cross) / SETTLE), start = t - 0.3 - i * 0.2;
            if (start > 0 && pass < 1) {
                const typed = clamp(start / (0.6 + raw.half * 0.24)), half = mix(page.first, raw.half, typed), big = L.tall ? Math.min(code.size, 1.15 / raw.half) : code.size, e = smooth(0, 1, near);
                const reach = (L.tall ? HIGH / 2 : raw.half) * big + 0.12, v = (2 * reach) / L.cross, still = 1 - e, x = code.left + half * code.size, y = code.y[i] + 0.022 * Math.sin(clock * 1.1 + i * 1.7) * still;
                const at = pass ? { x: ax * reach * (2 * pass - 1), y: ay * reach * (2 * pass - 1), z: -DIST } : {
                    x: rush(x, -ax * reach, ax * v, NEAR, near), y: rush(y, -ay * reach, ay * v, NEAR, near), z: mix(code.z, -DIST, smooth(0, 0.3, near)) + 0.35 * Math.sin(Math.PI * near),
                };
                list.push({
                    map, put: pose({ ...at, size: mix(code.size, big, e), deep: 1, yaw: code.yaw * still + 0.02 * still * Math.sin(clock * 0.6 + i) }), side: -1, power: out * clamp(start / 0.15), caret: typed < 1 ? 1 : -1, lock: 0, cut: 1,
                    half: [half, HIGH / 2, 0.045], area: [raw.area[0], raw.area[1], (raw.area[2] * half) / raw.half, raw.area[3]],
                });
            }
            if (!pass) return;
            const size = L.tall ? Math.min(1, 1.15 / made.half) : 1, reach = (L.tall ? HIGH / 2 : made.half) * size + 0.12, v = (2 * reach) / L.cross, along = land ? reach : reach * (2 * pass - 1);
            const put = pose({ x: ox * along, y: oy * along, z: -DIST + oz * along, yaw: L.yaw, size, deep: 1 }), sunk = scan > 0 ? smooth(-0.14, -0.02, scan - (0.5 - now.rows[i] / high / 2)) : 0;
            if (land) {
                const slot = mul(desk, pose({ x: now.rowX, y: now.rows[i], z: mix(LIFT, 0.05, sunk), size: now.rowSize, deep: 1 })), e = smooth(0, 1, land);
                for (let k = 0; k < 12; k++) put[k] = mix(put[k], slot[k], e);
                put[12] = glide(ox * reach, ox * v, slot[12], 0, SETTLE, land);
                put[13] = glide(oy * reach, oy * v, slot[13], 0, SETTLE, land);
                put[14] = glide(-DIST + oz * reach, oz * v, slot[14], 0, SETTLE, land) + (L.tall ? 0.5 : 0.25) * Math.sin(Math.PI * land);
            }
            const half = mix(made.half, now.rowHalf, smooth(0.45, 1, land));
            list.push({
                map, put, side: 1, power: out * (1 - sunk), caret: -1, cut: Math.max(1 - land * 4, 0), lock: land < 1 ? 0 : Math.exp((landing(i) - t) * 3), half: [half, HIGH / 2, 0.045],
                area: [made.area[0], made.area[1], (made.area[2] * half) / made.half, made.area[3]],
            });
        });
        return list;
    }

    // ── Une image ────────────────────────────────────────────────────────────

    function draw(dt) {
        const m = 1 - Math.exp(-dt * 4);
        mouse.x += (mouse.tx - mouse.x) * m;
        mouse.y += (mouse.ty - mouse.y) * m;
        mouse.push *= Math.exp(-dt * 1.4);
        mouse.force += (mouse.push - mouse.force) * m;
        kick += (pulse - kick) * (1 - Math.exp(-dt * 9));
        // La caméra glisse du code vers l'application pendant le cycle, et pivote quand la section arrive à l'écran
        const goal = !set || L.tall ? 0 : mix(-0.07, 0.03, smooth(0, 1, set.t / scanAt(set.n))), into = Math.max(lead, 0), past = Math.max(-lead, 0);
        swing += (goal - swing) * (1 - Math.exp(-dt * 0.9));
        const P = lens(L.focal, L.W / L.H);
        P[8] = -L.shift[0];
        P[9] = -L.shift[1];
        const world = pose({
            x: 0, y: 0, z: -DIST + kick * 0.16, yaw: L.yaw + swing + mouse.x * 0.05 + 0.02 * Math.sin(clock * 0.3) + (L.tall ? 0 : past * 0.3 - into * 0.55),
            pitch: L.pitch + mouse.y * 0.04 + into * 0.25 - past * 0.12,
        });
        // hold : ce qui est posé face à nous suit quand même les mouvements de la caméra
        const flow = mul(world, L.basis), seen = mul(P, flow), hold = mul(world, L.back);
        const tiles = [leaving, set].flatMap((group) => (group ? tilesOf(group) : [])), screen = set && deviceNow(), stop = screen && mul(P, mul(hold, screen.put));

        // Tant qu'il y a du code à lire, ce qui vole baisse aussi d'un ton devant lui
        const reading = set ? smooth(0.2, 1, set.t) * (1 - smooth(-0.3, 0.8, set.t - START - (set.n - 1) * STAGGER)) : 0, quiet = [...L.quiet, ...(set?.look.quiet ?? [9, 9, 0, 0])];
        calm += (reading - calm) * (1 - Math.exp(-dt * 5));
        end += ((set?.look.end ?? L.span[1]) - end) * (1 - Math.exp(-dt * 4));

        const start = ({ p, u }, vao) => {
            gl.useProgram(p);
            gl.bindVertexArray(vao);
            gl.uniformMatrix4fv(u.uPV, false, P);
            gl.uniformMatrix4fv(u.uFlow, false, flow);
            gl.uniformMatrix4fv(u.uSeen, false, seen);
            gl.uniform4fv(u["uQuiet[0]"], quiet);
            gl.uniform1f(u.uCalm, calm);
            gl.uniform1f(u.uSway, 0.5 * Math.sin(clock * 0.2));
            gl.uniform1f(u.uWarm, 1);
            gl.uniform3f(u.uWay, flow[0], flow[1], flow[2]);
            gl.uniform1f(u.uTime, clock);
            gl.uniform1f(u.uPulse, pulse);
            gl.uniform1f(u.uOpen, open);
            gl.uniform1f(u.uRadius, L.radius);
            gl.uniform1f(u.uSpeed, L.speed);
            gl.uniform2fv(u.uSpan, L.span);
            gl.uniform1f(u.uEnds, end);
            gl.uniform3fv(u.uLanes, L.lanes);
            gl.uniform2f(u.uRes, L.w, L.h);
            gl.uniform3f(u.uMouse, ...mouse.at, mouse.force);
            gl.uniform1f(u.uPx, L.unit * L.dpr * DIST * 0.0095);
            gl.uniform1i(u.uMap, 0);
            return u;
        };
        const instances = (it, count) => gl.drawElementsInstanced(gl.TRIANGLES, it.count, gl.UNSIGNED_SHORT, 0, count);
        gl.activeTexture(gl.TEXTURE0);
        film.begin();
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        let u = start(haze, flat.vao);
        gl.uniform2fv(u.uAt, L.shift);
        gl.uniform2f(u.uEnd, stop ? stop[12] / stop[15] : 9, stop ? stop[13] / stop[15] : 9);
        gl.uniform1f(u.uFlash, set && lit(set) ? 0.25 + 0.75 * Math.exp((scanAt(set.n) - set.t) * 1.1) : 0);
        gl.uniform1f(u.uTall, L.tall ? 1 : 0);
        gl.uniform2f(u.uSize, (L.unit * (L.tall ? 3 : 2.6)) / (L.W / 2), (L.unit * (L.tall ? 2 : 2.4)) / (L.H / 2));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        // Les objets pleins sont dessinés deux fois : pour l'image, puis pour la seule profondeur.
        // La lumière, ajoutée après, sait ainsi derrière quoi passer.
        const spun = (turn) => { const c = Math.cos(turn) * L.radius, s = Math.sin(turn) * L.radius; return mul(flow, new Float32Array([L.radius, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1])); };
        const still = spun(0);
        for (const [cls, it] of icons) it.on = clamp(it.on + (set?.project.tool === cls ? dt : -dt) * 2.2);
        const objects = (whole) => {
            // L'anneau, ses mâchoires et ses arcs
            let u = start(hoop, ring.vao);
            gl.uniformMatrix4fv(u.uM, false, still);
            gl.uniform1f(u.uGlow, 0);
            gl.drawElements(gl.TRIANGLES, ring.count, gl.UNSIGNED_SHORT, 0);
            if (whole) gl.uniform1f(u.uGlow, 1);
            for (const it of whole ? arcs : []) {
                gl.uniformMatrix4fv(u.uM, false, spun(it.turn * clock));
                gl.bindVertexArray(it.vao);
                gl.drawElements(gl.TRIANGLES, it.count, gl.UNSIGNED_SHORT, 0);
            }
            u = start(block, jaw.vao);
            gl.uniformMatrix4fv(u.uM, false, still);
            gl.uniform1f(u.uCount, BLOCKS);
            instances(jaw, BLOCKS);

            // L'appareil
            if (screen) {
                const { hw, hh, rim, thick, shot, scan, drawn, put } = screen;
                u = start(device, plaque.vao);
                gl.bindTexture(gl.TEXTURE_2D, shot.map && !shot.gone ? shot.map : dark);
                gl.uniformMatrix4fv(u.uM, false, mul(hold, put));
                gl.uniform4f(u.uBody, hw + rim / 2, hh + rim / 2, thick, rim * 1.6 + hw * (shot.phone ? 0.05 : 0.008));
                gl.uniform3f(u.uGlass, hw, hh, hw * (shot.phone ? 0.1 : 0.016));
                gl.uniform1f(u.uScan, scan);
                gl.uniform1f(u.uDrawn, drawn);
                gl.uniform1f(u.uBeat, beat);
                gl.uniform1f(u.uPower, 1);
                gl.drawElements(gl.TRIANGLES, plaque.count, gl.UNSIGNED_SHORT, 0);
            }

            // Les lignes de code et les fonctions
            u = start(tile, plaque.vao);
            gl.uniformMatrix4fv(u.uWorld, false, world);
            gl.uniform3fv(u.uAxis, L.axis);
            gl.uniform3f(u.uRing, world[12], world[13], world[14]);
            let page = null;
            for (const { put, half, area, side, power, caret, lock, cut, map } of tiles) {
                if (power < 0.01) continue;
                if (map !== page) gl.bindTexture(gl.TEXTURE_2D, page = map);
                gl.uniformMatrix4fv(u.uPose, false, mul(L.back, put));
                gl.uniform3fv(u.uHalf, half);
                gl.uniform4fv(u.uArea, area);
                gl.uniform1f(u.uSide, side);
                gl.uniform1f(u.uPower, power);
                gl.uniform1f(u.uCaret, caret);
                gl.uniform1f(u.uLock, lock);
                gl.uniform1f(u.uCut, cut);
                gl.depthMask(power > 0.5);
                gl.drawElements(gl.TRIANGLES, plaque.count, gl.UNSIGNED_SHORT, 0);
            }
            gl.depthMask(true);

            // L'outil du projet, au-dessus de l'anneau. Sur téléphone la place est prise par le code : il flotte à côté.
            for (const it of icons.values()) {
                if (!it.solid || it.on <= 0) continue;
                u = start(solid, it.solid.vao);
                gl.bindTexture(gl.TEXTURE_2D, it.map);
                const size = ((L.tall ? 0.5 : 0.6) * smooth(0, 1, it.on)) / Math.max(it.ratio, 1);
                gl.uniformMatrix4fv(u.uM, false, mul(world, pose({ ...L.icon, y: L.icon.y + 0.04 * Math.sin(clock * 1.1), yaw: 0.75 * Math.sin(clock * 0.7) - L.yaw + (1 - it.on) * 3, pitch: 0.1, size })));
                gl.uniform3f(u.uLight, 16 / 255, 185 / 255, 129 / 255);
                gl.uniform1f(u.uPower, 1);
                for (const side of [-1, 1]) {
                    gl.uniform1f(u.uBack, side);
                    gl.drawElements(gl.TRIANGLES, it.solid.count, gl.UNSIGNED_SHORT, 0);
                }
            }
        };
        objects(true);

        // Lumière : la graduation, le voile, les fils, la poussière, les signes et les étincelles
        gl.depthMask(false);
        u = start(dial, flat.vao);
        gl.uniformMatrix4fv(u.uM, false, still);
        gl.uniform1f(u.uCount, TICKS);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, TICKS);
        film.light();
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.colorMask(false, false, false, false);
        gl.disable(gl.BLEND);
        objects(false);
        gl.colorMask(true, true, true, true);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        u = start(veil, flat.vao);
        gl.uniform2f(u.uWave, 0.95 + since * 2.1, 0.9 * Math.exp(-since * 3.2));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        start(ribbon, threads.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, threads.count, threads.crew);
        start(dust, motes.vao);
        gl.drawArrays(gl.POINTS, 0, motes.count);
        u = start(digit, sheet.vao);
        gl.bindTexture(gl.TEXTURE_2D, figures);
        gl.uniform1f(u.uCount, SIGNS.length);
        gl.uniform1f(u.uSize, 0.078);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sheet.crew);
        if (since < 1.4) {
            u = start(spark, gerbe.vao);
            gl.uniform1fv(u["uBurst[0]"], burst);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, SPARKS);
        }
        gl.depthMask(true);

        film.end({
            at: [L.shift[0] * 0.5 + 0.5, L.shift[1] * 0.5 + 0.5], aspect: L.W / L.H, fade,
            shock: [(L.radius * L.unit) / L.H * 0.6 + since * 1.25, Math.exp(-since * 4)],
        });

        // L'application, par-dessus tout le reste : ses couleurs restent exactes et son texte net
        if (!screen || screen.scan < 0) return;
        const { hw, hh, thick, shot, scan, put } = screen;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        u = start(picture, flat.vao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, shot.map);
        gl.uniformMatrix4fv(u.uM, false, mul(hold, put));
        gl.uniform3f(u.uShape, hw, hh, hw * (shot.phone ? 0.1 : 0.016));
        gl.uniform1f(u.uFront, thick + 0.004);
        gl.uniform1f(u.uScan, scan);
        gl.uniform1f(u.uFade, fade);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // Une ligne passe l'anneau
    function strike() {
        pulse = 1;
        since = 0;
        burst.set([burst[1], burst[2], 0.001]);
    }

    function advance(dt) {
        const { n, shot } = set, before = set.t, scan = scanAt(n), waits = !shot.map && !shot.broken && before < scan && before + dt >= scan && set.late < PATIENCE;
        // La capture n'est pas encore là : les fonctions restent à l'écran en l'attendant
        if (waits) set.late += dt;
        else set.t += dt;
        const crossed = (at) => before < at && set.t >= at;
        let landed = 0;
        for (let i = 0; i < n; i++) {
            if (crossed(START + i * STAGGER + NEAR + L.cross * 0.3)) strike();
            if (crossed(landing(i) - 0.2)) beat = 1;
            landed += set.t > landing(i) - 0.3;
        }
        if (crossed(scan)) beat = 1;
        if (shot.map) set.drawn += (landed / n - set.drawn) * (1 - Math.exp(-dt * 3.5));
        const total = lengthOf(n), now = set.t < START + NEAR ? 0 : set.t < scan ? 1 : 2;
        onProgress(clamp(set.t / total));
        if (now !== phase) {
            phase = now;
            onPhase(now);
            // Pendant qu'on regarde l'application, le projet suivant est préparé
            if (now === 2 && after) { pages.sheet(after); pages.shot(after); loadIcon(after.tool); after = null; }
        }
        if (set.t > total && !set.sent) { set.sent = true; onCycle(); }
    }

    function frame(ms) {
        raf = 0;
        if (dead || !visible || gl.isContextLost()) return;
        const gap = ms - last, dt = clamp(gap / 1000, 0.001, 0.05), box = stage.getBoundingClientRect();
        last = ms;
        pace.tick(ms, gap);
        clock += dt;
        lead = clamp(box.top / L.H, -1, 1);
        fade = Math.min(fade + dt * 1.6, 1);
        if (lead < 0.7) open = Math.min(open + dt / 1.5, 1);
        pulse *= Math.exp(-dt * 3.2);
        beat *= Math.exp(-dt * 2.6);
        since += dt;
        for (let k = 0; k < 3; k++) burst[k] += dt;
        if (asked) { begin(asked); asked = null; }
        if (leaving && (leaving.gone += dt) > FLIP) leaving = null;
        if (set) advance(dt);
        draw(dt);
        raf = requestAnimationFrame(frame);
    }
    const wake = () => {
        if (raf || dead || !visible) return;
        last = performance.now();
        pace.skip(last, 900);
        raf = requestAnimationFrame(frame);
    };

    const onMove = (e) => {
        if (e.pointerType !== "mouse") return;
        mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
        const box = visible && stage.getBoundingClientRect();
        if (!box) return;
        mouse.at = [((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2];
        mouse.push = 0.85;
    };
    // Hors de l'écran tout s'arrête, et l'anneau se remontera au retour
    const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible) open = 0; wake(); }, { threshold: 0.02 });
    const sizes = new ResizeObserver(() => { if (!dead) { resize(); draw(0.001); } });
    window.addEventListener("pointermove", onMove, { passive: true });
    const onLost = (e) => e.preventDefault();
    canvas.addEventListener("webglcontextlost", onLost);
    document.fonts.addEventListener("loadingdone", refit);
    refit();

    // Premier dessin hors de vue : la carte graphique a tout préparé quand on arrive
    draw(0.001);
    canvas.style.visibility = "visible";
    watch.observe(stage);
    sizes.observe(stage);

    return {
        // next : le projet qui viendra sans doute après
        show(project, next) {
            asked = project;
            after = next;
            pages.sheet(project);
            pages.shot(project);
            loadIcon(project.tool);
        },
        destroy() {
            dead = true;
            cancelAnimationFrame(raf);
            pages.destroy();
            watch.disconnect();
            sizes.disconnect();
            window.removeEventListener("pointermove", onMove);
            canvas.removeEventListener("webglcontextlost", onLost);
            document.fonts.removeEventListener("loadingdone", refit);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
        },
    };
}
