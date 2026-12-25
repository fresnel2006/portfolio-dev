// Les certifications en 3D : un phare. Les certificats sont les panneaux de verre du tambour, une lampe tourne au centre,
// sa lumière sort entre eux, balaie l'air et le sol. Quand la page défile, le tambour tourne et les présente l'un après l'autre.
// WebGL2, sans bibliothèque.
import { clamp, mix, smooth } from "../voyage/camera.js";
import { createFilm } from "../chain/film.js";
import { slab } from "../chain/forms.js";
import { BRIGHT_F, DOWN_F, FULL_V, UP_F } from "../chain/shaders.js";
import { createPace, createTools, fit, wait } from "../webgl.js";
import * as S from "./shaders.js";

const TAU = Math.PI * 2;
const CARD = [0.86, 0.51, 0.03];                // un panneau : demi-largeur, demi-hauteur, demi-épaisseur
const ACROSS = 1.87, DOWN = 1.15;               // pas entre deux panneaux
const DIST = 7, PLUNGE = 0.24;                  // de l'oeil au panneau de face, regard un peu plongeant
const MASK = [512, 64], SHEET = [512, 304];   // la découpe de la lampe, un certificat écrit
const SPIN = 11;                                // secondes pour un tour de lampe
const FLIGHT = 1.15, FAR = 6;                   // durée d'un vol ; d'où viennent les panneaux à l'arrivée
const CREW = [4, 3, 2], STRIDE = 36;            // place, aspect, rotation d'un panneau
const PAGE = 11 / 255;                          // le fond du site
const POINTS = 1.45e6;                          // jamais plus de points que cela, même sur un grand écran

const wrap = (a) => a - TAU * Math.round(a / TAU);
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// section : elle est plus haute que l'écran, la scène y reste collée. slot : la place du tambour.
// items : { title, org, badge, url }. logos : l'image de chaque organisme.
export async function createLighthouse({ canvas, section, slot, items, logos, onShow, onProgress, isDead, tint = [0.063, 0.725, 0.506], edge = [0.35, 0.62, 1] }) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 absent");
    const { program, ready, idle, attributes, mesh, sharpen } = createTools(gl), N = items.length;
    const finish = {}, film = createFilm(gl, finish, { soft: 4, steps: 20 }), size = fit(canvas, canvas, 1, POINTS);
    if (size) film.size(size.w, size.h);

    const names = ["aCorner", "aDir", "aRow", "aAt", "aLook", "aSpin"], full = (frag) => program(FULL_V, frag);
    const pane = program(S.PANE_V, S.PANE_F, names), mask = program(S.MASK_V, S.MASK_F, names);
    const floor = program(S.FLOOR_V, S.FLOOR_F, ["aP"]), lamp = program(S.LAMP_V, S.LAMP_F, ["aP"]);
    Object.assign(finish, { bright: full(BRIGHT_F), down: full(DOWN_F), up: full(UP_F), rays: full(S.AIR_F), final: full(S.FINAL_F) });
    const fonts = Promise.all([500, 600].map((w) => document.fonts.load(`${w} 30px Poppins`))).catch(() => {});
    if (!(await ready([pane, mask, floor, lamp, ...Object.values(finish)], isDead))) return null;

    const panel = mesh(...slab()), plate = mesh([-1, -1, 1, -1, -1, 1, 1, 1], [2]), data = new Float32Array((N * STRIDE) / 4);
    gl.bindVertexArray(panel.vao);
    const crew = attributes(data, CREW, 3, 1, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);

    // Le tambour déroulé, vu par la lampe : noir où un panneau arrête la lumière
    const cut = { tex: gl.createTexture(), fbo: gl.createFramebuffer(), w: MASK[0], h: MASK[1] };
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, cut.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, ...MASK);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cut.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cut.tex, 0);

    // ── Les certificats écrits ───────────────────────────────────────────────

    const cards = gl.createTexture(), sheet = document.createElement("canvas"), ctx = sheet.getContext("2d", { willReadFrequently: true });
    [sheet.width, sheet.height] = SHEET;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, cards);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 6, gl.RGBA8, ...SHEET, N);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    sharpen(gl.TEXTURE_2D_ARRAY);
    const write = (value, x, y, size, weight, color) => {
        ctx.font = `${weight} ${size}px Poppins, sans-serif`;
        ctx.fillStyle = color;
        ctx.fillText(value, x, y);
    };
    const lines = (value, size, wide) => {
        ctx.font = `600 ${size}px Poppins, sans-serif`;
        const out = [""];
        for (const word of value.split(" ")) {
            const next = out.at(-1) ? `${out.at(-1)} ${word}` : word;
            if (out.at(-1) && ctx.measureText(next).width > wide) out.push(word);
            else out[out.length - 1] = next;
        }
        return out;
    };
    function print(i) {
        const { title, org, badge } = items[i], [W, H] = SHEET, logo = logos.get(org);
        ctx.clearRect(0, 0, W, H);
        if (logo) ctx.drawImage(logo, 34, 30, 46, 46);
        write(org, logo ? 94 : 34, 62, 25, 600, "#e6efec");
        let size = 38, rows = lines(title, size, W - 68);
        while (rows.length > 3 && size > 26) rows = lines(title, size -= 4, W - 68);
        rows.forEach((row, k) => write(row, 34, 172 + (k - (rows.length - 1) / 2) * size * 1.2 + size * 0.1, size, 600, "#fff"));
        write(badge, 34, H - 32, 23, 500, "#5eead4");
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, cards);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, W, H, 1, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    const printAll = async () => {
        for (let i = 0; i < N; i++) {
            print(i);
            if (i % 4 === 3) await idle(8);
            if (isDead()) return;
        }
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, cards);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        await idle();
    };
    const late = await Promise.race([fonts.then(() => false), wait(1500).then(() => true)]);
    await printAll();
    if (isDead()) return null;
    if (late) fonts.then(() => { if (!isDead()) printAll(); });

    // ── État ─────────────────────────────────────────────────────────────────

    let L = null, visible = false, dead = false, raf = 0, last = 0, clock = 0, beam = 0, fade = 0, time = -1, power = 0;
    let order = items.map((_, i) => i), chosen = N;                         // les certificats choisis, puis les autres
    let at = 0, focus = 0, hovered = -1, told = 0, toldAt = 0, bar = 0;     // la place présentée, le certificat éclairé, ce que la page affiche
    let turn = 0, speed = 0, laps = 0, drag = null, dragged = false;
    // La page qui défile : où elle en est, d'où le geste est parti, et le certificat sur lequel le tambour se cale
    const page = { p: 0, from: 0, speed: 0, idle: 1, fast: false, lock: -1, held: 0, aim: -1, touch: false };
    const mouse = { x: 0, y: 0, tx: 0, ty: 0, at: null, fresh: false }, drum = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const panels = items.map((_, i) => ({ i, a: 0, y: 0, r: 0, s: 1, yaw: 0, pitch: 0, lit: 0, over: 0, t: 1, hold: 0, from: null, to: null, rank: 0, depth: 0, box: null }));
    const pace = createPace(() => resize());

    // Chaque rangée fait le tour du tambour : il présente la première en un tour, puis la suivante
    const rowOf = (k) => Math.max(L.rows.findLastIndex(({ from }) => k >= from), 0);
    const angle = (k) => { const r = rowOf(Math.floor(k)), { from, count } = L.rows[r]; return (r + (k - from) / count) * TAU; };
    const seat = (k) => ({ a: angle(k), y: ((L.rows.length - 1) / 2 - rowOf(k)) * DOWN, r: L.radius, s: 1 });
    const settle = () => order.forEach((i, k) => Object.assign(panels[i], seat(k), { t: 1, to: seat(k), yaw: 0, pitch: 0 }));

    // Le défilement dans la section : 0 au premier certificat choisi, chosen - 1 au dernier
    const room = () => Math.max(section.offsetHeight - canvas.clientHeight, 1);
    const where = () => clamp(-section.getBoundingClientRect().top / room()) * (chosen - 1);
    const pinned = () => { const { top } = section.getBoundingClientRect(); return top < 1 && top > -room() - 1; };
    const scrollTo = (k, behavior) => window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY + (k / Math.max(chosen - 1, 1)) * room(), behavior });
    const start = () => {
        page.p = where();
        page.from = at = Math.round(page.p);
        page.lock = page.aim = -1;
        // Le tambour se tourne par le plus court chemin
        laps = TAU * Math.round((turn + angle(at)) / TAU);
    };

    function resize() {
        const { W, H, w, h } = fit(canvas, canvas, pace.scale, POINTS) ?? {}, phone = W < 700;
        if (!W) return;
        film.size(w, h);
        const floors = phone ? 3 : 2, first = Array.from({ length: floors + 1 }, (_, r) => Math.ceil((r * N) / floors)), same = L?.rows.length === floors;
        const rows = first.slice(0, -1).map((from, r) => ({ from, count: first[r + 1] - from }));
        const radius = (rows[0].count * ACROSS) / TAU, high = (floors * DOWN) / 2;
        const s = Math.sin(PLUNGE), c = Math.cos(PLUNGE), eye = [0, DIST * s, radius + DIST * c], up = [0, c, -s], ahead = [0, -s, -c];
        // Un point vu par un objectif de focale 1
        const see = (x, y, z) => {
            const dy = y - eye[1], dz = z - eye[2], depth = dy * ahead[1] + dz * ahead[2];
            return [x / depth, (dy * up[1] + dz * up[2]) / depth, depth];
        };
        const top = Math.max(see(0, high, radius)[1], see(0, high, -radius)[1]), low = see(0, -high - 0.2, radius + 0.2)[1];
        const side = Math.max(...Array.from({ length: 24 }, (_, k) => see(Math.sin((k / 24) * Math.PI) * radius, 0, Math.cos((k / 24) * Math.PI) * radius)[0]));
        const box = canvas.getBoundingClientRect(), place = slot.getBoundingClientRect();
        const focal = Math.min(place.height / (top - low), phone ? (W * 0.6 * DIST) / (CARD[0] * 2) : place.width / (side * 2 + 0.06));
        const fx = (focal * 2) / W, fy = (focal * 2) / H, near = 0.5, far = 60, A = (far + near) / (far - near), B = (-2 * far * near) / (far - near);
        const foot = clamp((box.bottom - place.bottom) / H + 0.02, 0.12, 1), sx = ((place.left + place.width / 2 - box.left) / W) * 2 - 1, sy = 1 - ((place.top + place.height / 2 - box.top) / H) * 2 - ((top + low) / 2) * fy;
        const cy = [sx * ahead[1], fy * up[1] + sy * ahead[1], A * ahead[1], ahead[1]], cz = [sx * ahead[2], fy * up[2] + sy * ahead[2], A * ahead[2], ahead[2]];
        L = {
            W, H, w, h, rows, radius, eye, up, ahead, view: [fx, fy, sx, sy], grip: (focal / DIST) * radius,
            ring: [radius, high + 0.3, -high - 0.32, 0], text: [(place.left - box.left) / W, w], foot: [foot - 0.13, foot],
            PV: new Float32Array([fx, 0, 0, 0, ...cy, ...cz, ...[0, 1, 2, 3].map((k) => -(cy[k] * eye[1] + cz[k] * eye[2]) + (k === 2 ? B : 0))]),
            spot: (x, y, z) => { const [a, b, depth] = see(x, y, z); return [a * fx + sx, b * fy + sy, depth]; },
        };
        if (!same) { settle(); start(); turn = laps - angle(at); }
    }

    // ── Dessin ───────────────────────────────────────────────────────────────

    const tilt = (x, y, z) => [drum[0] * x + drum[3] * y + drum[6] * z, drum[1] * x + drum[4] * y + drum[7] * z, drum[2] * x + drum[5] * y + drum[8] * z];
    // Le coin d'un panneau (x, y : -1 ou 1), placé comme sur la carte graphique
    const corner = ({ a, y: high, r, s, yaw, pitch }, x, y) => {
        const px = x * CARD[0] * s, c = Math.cos(pitch), q = Math.sin(pitch), py = y * CARD[1] * s * c, pz = y * CARD[1] * s * q, turned = a + turn + yaw;
        return tilt(px * Math.cos(turned) + pz * Math.sin(turned) + Math.sin(a + turn) * r, py + high, pz * Math.cos(turned) - px * Math.sin(turned) + Math.cos(a + turn) * r);
    };

    // Place chaque panneau, les range (le fond, l'avant, la rangée du bas en dernier, chacun du plus loin au plus proche),
    // et mesure la zone qu'ils occupent. Seule la rangée du bas est assez près du sol pour s'y refléter.
    function arrange() {
        const p = 0.05 * mouse.y + 0.012 * Math.sin(clock * 0.5), q = -0.045 * mouse.x + 0.01 * Math.sin(clock * 0.37);
        const cp = Math.cos(p), sp = Math.sin(p), cq = Math.cos(q), sq = Math.sin(q);
        drum.set([cq, cp * sq, sp * sq, -sq, cp * cq, sp * cq, 0, -sp, cp]);
        const foot = (1 - L.rows.length / 2) * DOWN;
        let x0 = 1, y0 = 1, x1 = -1, y1 = -1;
        for (const it of panels) {
            const [cx, cy, cz] = tilt(Math.sin(it.a + turn) * it.r, it.y, Math.cos(it.a + turn) * it.r);
            it.rank = cz > 0 ? 1 + (it.y < foot) : 0;
            it.depth = L.spot(cx, cy, cz)[2];
            it.box = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
                const [wx, wy, wz] = corner(it, x, y), [u, v] = L.spot(wx, wy, wz), low = it.rank > 1 ? L.spot(wx, L.ring[2] * 2 - wy, wz)[1] : v;
                x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v, low); y1 = Math.max(y1, v);
                return [u, v];
            });
        }
        const sorted = [...panels].sort((m, n) => m.rank - n.rank || n.depth - m.depth);
        sorted.forEach((it, k) => data.set([it.a + turn, it.y, it.r, it.s, it.i, it.lit, it.over, it.yaw, it.pitch], (k * STRIDE) / 4));
        const px = (v, all, out) => clamp(Math.round((v * 0.5 + 0.5) * all) + out * 6, 0, all), left = px(x0, L.w, -1), low = px(y0, L.h, -1);
        const wide = Math.max(px(x1, L.w, 1) - left, 1), high = Math.max(px(y1, L.h, 1) - low, 1), right = left + wide, over = low + high;
        return {
            back: panels.filter((it) => !it.rank).length, low: panels.filter((it) => it.rank > 1).length, zone: [left, low, wide, high],
            around: [[0, 0, L.w, low], [0, over, L.w, L.h - over], [0, low, left, high], [right, low, L.w - right, high]].filter(([, , w, h]) => w > 0 && h > 0),
        };
    }

    const common = ({ p, u }) => {
        gl.useProgram(p);
        gl.uniformMatrix4fv(u.uPV, false, L.PV);
        gl.uniformMatrix3fv(u.uDrum, false, drum);
        gl.uniform3fv(u.uTint, tint);
        gl.uniform3fv(u.uEdge, edge);
        gl.uniform3fv(u.uEye, L.eye);
        gl.uniform3fv(u.uCard, CARD);
        gl.uniform3fv(u.uUp, L.up);
        gl.uniform3fv(u.uAhead, L.ahead);
        gl.uniform4fv(u.uRing, L.ring);
        gl.uniform4fv(u.uView, L.view);
        gl.uniform2fv(u.uText, L.text);
        gl.uniform1f(u.uPower, power);
        gl.uniform1f(u.uBeam, beam);
        return u;
    };
    const bind = (target, tex) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(target, tex); };
    const many = (start, count) => {
        if (!count) return;
        gl.bindVertexArray(panel.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, crew);
        let off = start * STRIDE;
        CREW.forEach((n, i) => { gl.vertexAttribPointer(3 + i, n, gl.FLOAT, false, STRIDE, off); off += n * 4; });
        gl.drawElementsInstanced(gl.TRIANGLES, panel.count, gl.UNSIGNED_SHORT, 0, count);
    };
    // Des panneaux de verre, du plus loin au plus proche. flip : -1 pour leur reflet dans le sol
    const glass = (start, count, flip) => {
        const u = common(pane);
        gl.uniform1f(u.uFlip, flip);
        gl.cullFace(flip < 0 ? gl.FRONT : gl.BACK);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        bind(gl.TEXTURE_2D, null);
        bind(gl.TEXTURE_2D_ARRAY, cards);
        many(start, count);
    };
    // De la lumière, qui s'ajoute : sur le sol, ou la lampe
    const light = (what, parts) => {
        common(what);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        gl.blendFunc(gl.ONE, gl.ONE);
        bind(gl.TEXTURE_2D_ARRAY, null);
        bind(gl.TEXTURE_2D, cut.tex);
        gl.bindVertexArray(plate.vao);
        for (const part of parts) {
            gl.scissor(...part);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
    };

    function draw() {
        if (!L || gl.isContextLost()) return;
        const { back, low, zone, around } = arrange();
        gl.bindBuffer(gl.ARRAY_BUFFER, crew);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);

        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        bind(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, cut.fbo);
        gl.viewport(0, 0, ...MASK);
        gl.clearColor(1, 1, 1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        const u = common(mask);
        for (const slip of [-1, 0, 1]) { gl.uniform1f(u.uSlip, slip); many(0, N); }
        bind(gl.TEXTURE_2D, cut.tex);
        gl.generateMipmap(gl.TEXTURE_2D);

        // Autour des panneaux, bords lissés : leur reflet dans le sol, la lumière au sol, le fond du tambour, la lampe, puis l'avant
        film.begin();
        gl.clearColor(PAGE, PAGE, PAGE, 1);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(...zone);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.BLEND);
        glass(N - low, low, -1);
        light(floor, [zone]);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        glass(0, back, 1);
        light(lamp, [zone]);
        glass(back, N - back, 1);
        gl.disable(gl.SCISSOR_TEST);
        film.light([zone]);

        // Le reste de l'image n'est que lumière
        gl.enable(gl.SCISSOR_TEST);
        light(floor, around);
        light(lamp, around);
        gl.disable(gl.SCISSOR_TEST);
        film.end({ at: L.foot, fade, air: { map: cut, set: () => { common(finish.rays); } } });
    }

    // ── Mouvement ────────────────────────────────────────────────────────────

    const fly = (it, to, hold) => {
        const from = { a: it.a, y: it.y, r: it.r, s: it.s };
        Object.assign(it, { from, to: { ...to, a: from.a + wrap(to.a - from.a) }, t: 0, hold });
    };
    function enter() {
        time = 0;
        order.forEach((i, k) => {
            const it = panels[i], to = seat(k), out = Math.abs(wrap(to.a + turn)) / Math.PI, low = rowOf(k) % 2;
            Object.assign(it, { a: to.a - 1.5 - out, y: to.y + (low ? -1.6 : 1.6), r: L.radius + FAR, s: 0.6, lit: 0 });
            fly(it, to, out * 0.75 + low * 0.06);
        });
    }

    // Le tambour suit le défilement, avec un palier devant chaque certificat. Un petit geste suffit pour amener le suivant :
    // dès que le défilement ralentit, le tambour se cale. Puis la page se recale en silence sur ce qu'on voit
    // (la scène est collée à l'écran, rien ne bouge) : le geste suivant repart toujours du même endroit.
    function follow(dt) {
        const p = where(), step = p - page.p, far = p - page.from, end = chosen - 1;
        page.p = p;
        page.speed += (step / dt - page.speed) * Math.min(dt * 14, 1);
        page.idle = Math.abs(step) > 0.002 ? 0 : page.idle + dt;
        if (!page.idle) mouse.fresh = false;
        if (dragged && drag) { at = drag.at; return; }

        // drift : ce que le ralenti va encore parcourir
        const quick = Math.abs(page.speed), drift = page.idle > 0.03 ? 0 : page.speed * 0.25;
        const near = clamp(Math.abs(far) < 1 ? page.from + (Math.abs(far) > 0.12 ? Math.sign(far) : 0) : Math.round(p + drift), 0, end);
        if (quick > 2.2) page.fast = true;
        if (page.lock >= 0 && (quick > 2.2 || Math.abs(p - page.held) > 0.6)) page.lock = -1;
        if (page.lock < 0 && ((page.fast && quick < 1.3) || page.idle > 0.1)) Object.assign(page, { lock: near, held: p, fast: false });
        const k = Math.floor(p), f = p - k;
        at = page.lock >= 0 ? page.lock : k + (f < 0.5 ? 2 * f * f : 1 - 2 * (1 - f) ** 2);

        if (page.idle < 0.15 || page.touch) return;
        page.from = page.lock;
        page.aim = page.lock = -1;
        if (Math.abs(p - page.from) > 0.02 && p > 0 && p < end) { scrollTo(page.from, "instant"); page.p = where(); }
    }

    function step(dt) {
        clock += dt;
        if (time < 0) return;
        time += dt;
        beam += (dt * TAU * (1 + Math.min(Math.abs(speed), 4))) / SPIN;     // la lampe s'emballe un peu avec le tambour
        fade = Math.min(fade + dt * 2.2, 1);
        power = smooth(0.9, 1.9, time);

        const goal = laps - angle(at);
        if (dragged && drag) { speed = 0; turn = goal; }
        else { speed += ((goal - turn) * 130 - speed * 22) * dt; turn += speed * dt; }
        mouse.x += (mouse.tx - mouse.x) * (1 - Math.exp(-dt * 5));
        mouse.y += (mouse.ty - mouse.y) * (1 - Math.exp(-dt * 5));

        focus = hovered >= 0 ? hovered : order[clamp(Math.round(at), 0, chosen - 1)];
        const quick = 1 - Math.exp(-dt * 10), slow = 1 - Math.exp(-dt * 4);
        order.forEach((i, k) => {
            const it = panels[i];
            it.over += ((i === focus ? 1 : 0) - it.over) * quick;
            if (it.hold > 0) { it.hold -= dt; return; }
            it.lit += ((k < chosen ? 1 : 0.26) - it.lit) * slow;
            it.t = Math.min(it.t + dt / FLIGHT, 1);
            const e = ease(it.t), hop = Math.sin(Math.PI * it.t), from = it.from ?? it.to, way = Math.sign(it.to.a - from.a) || 1;
            it.a = mix(from.a, it.to.a, e);
            it.y = mix(from.y, it.to.y, e);
            it.r = mix(from.r, it.to.r, e) + hop * 0.9 + 0.36 * it.over;
            it.s = mix(from.s, it.to.s, e) + 0.05 * it.over;
            it.yaw = hop * way * 0.7;
            it.pitch = hop * -0.22;
        });
    }

    // Quel panneau est sous la souris ? Le plus proche dont elle est à l'intérieur.
    function under(x, y) {
        const box = canvas.getBoundingClientRect(), u = ((x - box.left) / L.W) * 2 - 1, v = 1 - ((y - box.top) / L.H) * 2;
        const inside = (corners) => corners.every(([ax, ay], k) => { const [bx, by] = corners[(k + 1) % 4]; return (bx - ax) * (v - ay) - (by - ay) * (u - ax) >= 0; });
        const hits = panels.filter((it) => it.rank && it.box && it.lit > 0.4 && inside(it.box));
        return hits.sort((m, n) => m.depth - n.depth)[0]?.i ?? -1;
    }

    function frame(ms) {
        raf = 0;
        if (dead || !visible || !L || gl.isContextLost()) return;
        const gap = ms - last, dt = clamp(gap / 1000, 0.001, 0.05);
        last = ms;
        pace.tick(ms, gap);
        if (time < 0) {
            const box = canvas.getBoundingClientRect();
            if ((window.innerHeight - box.top) / box.height > 0.5) enter();
        }
        follow(dt);
        for (let left = dt; left > 0; left -= 0.012) step(Math.min(left, 0.012));
        if (time >= 0) draw();

        // La souris éclaire un autre certificat, tant que la page ne défile pas
        const seen = mouse.at && !drag && time > 1.6 ? under(...mouse.at) : -1;
        hovered = mouse.fresh ? seen : -1;
        const word = seen < 0 ? "Tourner" : "Voir le certificat";
        if (slot.dataset.cursor !== word) slot.dataset.cursor = word;

        // Le texte de la page suit, sans clignoter quand on défile très vite
        if (focus !== told && ms - toldAt > 90) {
            onShow(focus, Math.sign(order.indexOf(focus) - order.indexOf(told)) || 1);
            told = focus;
            toldAt = ms;
        }
        const next = mix(bar, (clamp(at, 0, chosen - 1) + 1) / chosen, 1 - Math.exp(-dt * 12));
        if (Math.abs(next - bar) > 5e-4) onProgress(bar = next);

        raf = requestAnimationFrame(frame);
    }
    const wake = () => {
        if (raf || dead || !visible) return;
        last = performance.now();
        pace.skip(last, 900);
        raf = requestAnimationFrame(frame);
    };

    // ── Gestes ───────────────────────────────────────────────────────────────

    const onMove = (e) => {
        if (e.pointerType === "mouse") {
            const r = slot.getBoundingClientRect();
            mouse.at = [e.clientX, e.clientY];
            mouse.fresh = true;
            mouse.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
            mouse.ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
        }
        if (drag?.id !== e.pointerId) return;
        if (!dragged) {
            if (Math.abs(e.clientX - drag.x) < 7) return;
            Object.assign(drag, { x: e.clientX, from: at, at, stuck: pinned() });
            dragged = true;
            slot.setPointerCapture(e.pointerId);
            slot.dataset.held = "";
        }
        // Le tambour suit la main, et la page suit le tambour
        const one = (L.grip * TAU) / L.rows[rowOf(Math.floor(drag.from))].count, t = performance.now();
        const next = clamp(drag.from - (e.clientX - drag.x) / one, -0.35, chosen - 0.65);
        drag.speed = mix(drag.speed, (next - drag.at) / Math.max((t - drag.t) / 1000, 0.004), 0.4);
        drag.t = t;
        drag.at = next;
        if (drag.stuck) scrollTo(clamp(next, 0, chosen - 1), "instant");
    };
    const onDown = (e) => {
        if (e.button || time < 1) return;
        dragged = false;
        drag = { id: e.pointerId, x: e.clientX, t: performance.now(), speed: 0 };
    };
    const onUp = (e) => {
        if (drag?.id !== e.pointerId) return;
        const { from, at: here, speed: v, stuck, t } = drag;
        drag = null;
        delete slot.dataset.held;
        if (!dragged || !stuck) return;
        // Il continue sur sa lancée, puis s'arrête sur un certificat
        const still = performance.now() - t > 90, start = Math.round(from);
        let k = Math.round(here + (still ? 0 : clamp(v, -14, 14) * 0.16));
        if (k === start && Math.abs(here - from) > 0.2) k += Math.sign(here - from);
        page.from = clamp(k, 0, chosen - 1);
        if (!still) speed = (-v * TAU) / L.rows[rowOf(start)].count;
        scrollTo(page.from, "instant");
        Object.assign(page, { p: where(), speed: 0, lock: -1, fast: false });
    };
    const onLeave = () => { mouse.at = null; mouse.fresh = false; mouse.tx = mouse.ty = 0; };
    const onClick = (e) => {
        if (dragged || time < 1.6) return;
        const i = under(e.clientX, e.clientY), k = order.indexOf(i);
        if (i < 0) return;
        // Au doigt, le premier appui amène le certificat, le second l'ouvre
        if (e.pointerType === "mouse" || i === focus) window.open(items[i].url, "_blank", "noopener");
        else if (k < chosen) scrollTo(k);
    };
    const onTouch = (e) => { page.touch = e.touches.length > 0; };
    const touches = ["touchstart", "touchend", "touchcancel"];
    const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }, { threshold: 0.02 });
    const sizes = new ResizeObserver(() => { if (!dead) { resize(); draw(); } });
    const onLost = (e) => e.preventDefault();
    const events = [["pointermove", onMove], ["pointerdown", onDown], ["pointerup", onUp], ["pointercancel", onUp], ["pointerleave", onLeave], ["click", onClick]];
    for (const [type, fn] of events) slot.addEventListener(type, fn);
    for (const type of touches) window.addEventListener(type, onTouch, { passive: true });
    canvas.addEventListener("webglcontextlost", onLost);

    resize();
    // Une première image pendant que la scène est loin : la carte graphique a tout préparé quand on arrive
    if (canvas.getBoundingClientRect().top > window.innerHeight) draw();
    canvas.style.visibility = "visible";
    watch.observe(canvas);
    sizes.observe(canvas);
    sizes.observe(slot);

    return {
        // Les certificats choisis viennent devant, les autres s'éteignent au fond
        choose(list) {
            if (!L || (list.length === chosen && list.every((i, k) => order[k] === i))) return;
            order = [...list, ...items.map((_, i) => i).filter((i) => !list.includes(i))];
            chosen = list.length;
            told = -1;
            start();
            if (time >= 0) order.forEach((i, k) => fly(panels[i], seat(k), Math.min(k, 14) * 0.022));
            else settle();
        },
        // Le certificat suivant ou précédent : c'est la page qui défile jusqu'à lui
        go(by) {
            page.aim = clamp((page.aim < 0 ? Math.round(at) : page.aim) + by, 0, chosen - 1);
            scrollTo(page.aim);
        },
        destroy() {
            dead = true;
            cancelAnimationFrame(raf);
            watch.disconnect();
            sizes.disconnect();
            for (const [type, fn] of events) slot.removeEventListener(type, fn);
            for (const type of touches) window.removeEventListener(type, onTouch);
            canvas.removeEventListener("webglcontextlost", onLost);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
        },
    };
}
