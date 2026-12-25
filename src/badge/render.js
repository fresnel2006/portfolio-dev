// Rendu WebGL2 du badge, sans bibliothèque : cordon en tissu, mousqueton en métal, carte en verre.
import { COUNT, add, cross, dot, norm, rotate, sub } from "./physics.js";
import { DEPTH, LOOKS, VERTEX, fragment } from "./shaders.js";
import { createTools, wait } from "../webgl.js";

const SUB = 5;             // points de courbe entre deux points du cordon
const SAMPLES = (COUNT - 1) * SUB + 1;
const STRIDE = 8;          // position, normale, uv
const HALO = 320;

// ─── Formes ──────────────────────────────────────────────────────────────────

const roundedBox = (w, h, d, r, lift, n = 8) => {
    const out = [], half = [w / 2 - r, h / 2 - r, d / 2 - r];
    const at = (axis, sign, a, b) => {
        const c = [0, 0, 0];
        c[axis] = sign;
        c[(axis + 1) % 3] = a;
        c[(axis + 2) % 3] = b;
        const e = c.map((v, i) => v * (half[i] + r));
        const inner = e.map((v, i) => Math.max(-half[i], Math.min(half[i], v)));
        const nrm = norm(sub(e, inner)), p = add(inner, nrm, r);
        return [p[0], p[1] + lift, p[2], ...nrm, 0, 0];
    };
    // Points resserrés vers les arêtes, pour que l'arrondi reste lisse
    const steps = Array.from({ length: n + 1 }, (_, i) => Math.sin(((i / n) * 2 - 1) * Math.PI / 2));
    for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
            const a = at(axis, s, steps[i], steps[j]), b = at(axis, s, steps[i + 1], steps[j]);
            const c = at(axis, s, steps[i + 1], steps[j + 1]), e = at(axis, s, steps[i], steps[j + 1]);
            out.push(...a, ...b, ...c, ...a, ...c, ...e);
        }
    }
    return out;
};

// Tube le long d'un chemin (anneau du mousqueton, émerillon)
const tube = (path, radius, closed, sides = 12) => {
    const n = path.length, rings = path.map((p, i) => {
        const a = path[closed ? (i + n - 1) % n : Math.max(i - 1, 0)], b = path[closed ? (i + 1) % n : Math.min(i + 1, n - 1)];
        const t = norm(sub(b, a)), side = norm(cross(t, closed ? [0.78, 0, -0.62] : [1, 0, 0])), up = cross(side, t);
        return Array.from({ length: sides + 1 }, (_, k) => {
            const g = (k / sides) * Math.PI * 2, nrm = add(side.map((c) => c * Math.cos(g)), up, Math.sin(g));
            return [...add(p, nrm, radius(i / (n - 1))), ...nrm, 0, 0];
        });
    });
    const out = [];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
        const a = rings[i], b = rings[(i + 1) % n];
        for (let k = 0; k < sides; k++) out.push(...a[k], ...b[k], ...b[k + 1], ...a[k], ...b[k + 1], ...a[k + 1]);
    }
    return out;
};

// Tranche d'un rectangle arrondi (contour de la carte, intérieur de la fente)
const outline = (w, h, r, depth, side, cy = 0) => {
    const pts = [], out = [], z = depth / 2;
    for (let c = 0; c < 4; c++) for (let i = 0; i <= 10; i++) {
        const a = (c + i / 10) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1;
        pts.push([sx * (w / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
    }
    const v = (o, d) => [o[0], o[1], d, o[2] * side, o[3] * side, 0, 0, 0];
    pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        out.push(...v(p, z), ...v(p, -z), ...v(q, -z), ...v(p, z), ...v(q, -z), ...v(q, z));
    });
    return out;
};

// Le métal, pour une carte de taille 1 : l'anneau ovale qui traverse la fente (un peu tourné pour qu'on le voie), l'émerillon, la pince du cordon
const metal = () => {
    const loop = Array.from({ length: 44 }, (_, i) => {
        const a = (i / 44) * Math.PI * 2, x = Math.cos(a) * 11;
        return [x * 0.62, Math.sin(a) * 11 + (Math.sin(a) > 0 ? 28 : 7), x * 0.78];
    });
    return new Float32Array([
        ...tube(loop, () => 2.5, true),
        ...tube([38, 41, 44, 47, 52].map((y) => [0, y, 0]), (k) => (k < 0.4 ? 6 : 4), false, 18),
        ...roundedBox(45, 19, 9, 3, 58),
    ]);
};

const quad = (w, h, z, nz) => {
    const v = (x, y) => [x * w / 2, y * h / 2, z, 0, 0, nz, x / 2 + 0.5, y / 2 + 0.5];
    return [...v(-1, -1), ...v(1, -1), ...v(1, 1), ...v(-1, -1), ...v(1, 1), ...v(-1, 1)];
};

const basis = (x, y, z, p) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...p, 1]);
const IDENTITY = basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]);
const neg = (a) => [-a[0], -a[1], -a[2]];

// ─── Cordon ──────────────────────────────────────────────────────────────────

// Transport d'un repère le long de la courbe, sans torsion parasite
const carry = (x, from, to) => {
    const k = dot(x, to) / Math.max(1 + dot(from, to), 0.02);
    return norm(sub(x, [(from[0] + to[0]) * k, (from[1] + to[1]) * k, (from[2] + to[2]) * k]));
};

const buildStrap = (rig, L, buffer) => {
    const P = rig.nodes.map((o) => o.p), pts = [];
    for (let i = 0; i < COUNT - 1; i++) {
        const a = P[Math.max(i - 1, 0)], b = P[i], c = P[i + 1], d = P[Math.min(i + 2, COUNT - 1)];
        for (let j = 0; j < SUB; j++) {
            const t = j / SUB, t2 = t * t, t3 = t2 * t;
            pts.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
        }
    }
    pts.push(P[COUNT - 1]);
    const e = pts.length - 1;

    const T = pts.map((_, i) => {
        const d = sub(pts[Math.min(i + 1, e)], pts[Math.max(i - 1, 0)]);
        return Math.hypot(...d) < 0.01 ? [0, -1, 0] : norm(d);
    });
    const X = [carry([1, 0, 0], [0, -1, 0], T[0])];
    for (let i = 1; i <= e; i++) X.push(carry(X[i - 1], T[i - 1], T[i]));

    // Angle entre le bout du cordon et la carte : c'est la torsion à répartir
    const side = rotate(rig.card.q, [1, 0, 0]);
    let angle = Math.atan2(dot(cross(X[e], side), T[e]), dot(X[e], side));
    angle += Math.round((rig.twist - angle) / (Math.PI * 2)) * Math.PI * 2;
    rig.twist = angle;
    rig.axis = T[e];

    const hw = L.strap / 2, th = 1.1 * L.scale, tile = L.strap * 8;
    let run = 0;
    const rows = pts.map((p, i) => {
        const k = i / e, a = angle * k * k * (3 - 2 * k);
        const x = add(X[i].map((c) => c * Math.cos(a)), cross(T[i], X[i]), Math.sin(a));
        if (i) run += Math.hypot(...sub(p, pts[i - 1]));
        return { p, x, n: cross(x, neg(T[i])), v: -run / tile };
    });
    // L'imprimé est attaché au bas : quand on tire, du cordon neuf sort d'en haut
    for (const r of rows) r.v += run / tile;

    let o = 0;
    const put = (r, sx, sn, n, u) => {
        for (let c = 0; c < 3; c++) {
            buffer[o + c] = r.p[c] + r.x[c] * sx * hw + r.n[c] * sn * th;
            buffer[o + 3 + c] = n[c];
        }
        buffer[o + 6] = u;
        buffer[o + 7] = r.v;
        o += STRIDE;
    };
    // Recto, verso, puis les deux tranches
    const strips = [
        [-1, 1, 1, 1, (r) => r.n, 0, 1],
        [1, -1, -1, -1, (r) => neg(r.n), 0, 1],
        [1, 1, 1, -1, (r) => r.x, 0.03, 0.03],
        [-1, -1, -1, 1, (r) => neg(r.x), 0.03, 0.03],
    ];
    for (let i = 0; i < e; i++) {
        const a = rows[i], b = rows[i + 1];
        for (const [x1, n1, x2, n2, normal, u1, u2] of strips) {
            const na = normal(a), nb = normal(b);
            put(a, x1, n1, na, u1); put(b, x1, n1, nb, u1); put(b, x2, n2, nb, u2);
            put(a, x1, n1, na, u1); put(b, x2, n2, nb, u2); put(a, x2, n2, na, u2);
        }
    }
};

// ─── Moteur ──────────────────────────────────────────────────────────────────

// À appeler le plus tôt possible : la carte graphique compile les matières pendant que la page s'affiche
export function openStage() {
    const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return null;
    const tools = createTools(gl);
    return { canvas, gl, tools, looks: Object.fromEntries(LOOKS.map((name) => [name, tools.program(VERTEX, fragment(name))])) };
}

export async function createRenderer({ canvas, gl, tools: { ready, mesh, sharpen }, looks }, art, isDead) {
    const metals = metal();
    if (!(await ready(Object.values(looks), isDead, false))) return null;     // l'ouverture n'attend que lui

    const texture = (source, wrap = gl.CLAMP_TO_EDGE) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        sharpen(gl.TEXTURE_2D);
        return t;
    };
    // Le portrait ne change jamais ; les textes sont redessinés quand la police arrive
    const portrait = texture(art.portrait);
    let tex = {}, foils = null;
    const print = ({ front, back, strap }) => {
        Object.values(tex).forEach((t) => gl.deleteTexture(t));
        tex = { front: texture(front.image), back: texture(back.image), strap: texture(strap, gl.REPEAT) };
        foils = { front: front.foil, back: back.foil };
    };
    await wait(0);
    print(art);

    let L = null, M = {};
    const ribbon = new Float32Array((SAMPLES - 1) * 4 * 6 * STRIDE);
    const solid = (points, usage) => mesh(points, [3, 3, 2], null, usage);
    const free = () => {
        for (const m of Object.values(M)) { gl.deleteBuffer(m.buffer); gl.deleteVertexArray(m.vao); }
        M = {};
    };

    const layout = (l) => {
        L = l;
        free();
        const s = l.scale, t = 11 * s;
        M = {
            metal: solid(metals.map((v, i) => (i % STRIDE < 3 ? v * s : v))),
            edge: solid([...outline(l.width, l.height, l.radius, t, 1), ...outline(l.slotW * 2, 14 * s, 7 * s, t, -1, l.height / 2 - l.slot)]),
            front: solid(quad(l.width, l.height, t / 2, 1)),
            back: solid(quad(l.width, l.height, -t / 2, -1)),
            glow: solid(quad(l.width + HALO, l.height + HALO, -12, 1)),
            strap: solid(ribbon, gl.DYNAMIC_DRAW),
        };
    };

    const resize = (w, h, ratio) => {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
        gl.viewport(0, 0, canvas.width, canvas.height);
    };

    // Dessine une partie du badge avec sa matière. own : les réglages propres à cette partie
    const paint = (name, model, common, own) => {
        const { p, u } = looks[name];
        gl.useProgram(p);
        gl.uniformMatrix4fv(u.uModel, false, model);
        gl.uniform1i(u.uTex2, 1);
        common(u);
        own?.(u);
        gl.bindVertexArray(M[name].vao);
        gl.drawArrays(gl.TRIANGLES, 0, M[name].count);
    };
    const bind = (a, b = a) => {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, b);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, a);
    };

    // lamp : la lampe derrière la lentille. touch : la souris sur la carte. sway : le glissement des reflets.
    const draw = (rig, { reveal, lamp, touch, sway, time }) => {
        buildStrap(rig, L, ribbon);
        gl.bindBuffer(gl.ARRAY_BUFFER, M.strap.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribbon);

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        const common = (u) => {
            gl.uniform2f(u.uCenter, L.cx, L.cy);
            gl.uniform2f(u.uRes, L.span, L.h);
            gl.uniform1f(u.uLeft, L.left);
            gl.uniform1f(u.uTime, time);
            gl.uniform2fv(u.uLamp, lamp);
            gl.uniform2fv(u.uTouch, touch);
            gl.uniform2fv(u.uSway, sway);
            gl.uniform2f(u.uSize, L.width, L.height);
            gl.uniform3f(u.uShape, L.border, L.radius, L.scale);
        };

        const q = rig.card.q, side = rotate(q, [1, 0, 0]), facing = rotate(q, [0, 0, 1]);
        const model = basis(side, rotate(q, [0, 1, 0]), facing, rig.card.p);

        // Halo vert et ombre derrière la carte, comme sur le portrait d'origine
        gl.disable(gl.DEPTH_TEST);
        bind(tex.strap);
        paint("glow", model, common, (u) => {
            gl.uniform2f(u.uSize, L.width + HALO, L.height + HALO);
            gl.uniform1f(u.uGlow, Math.abs(facing[2]));
        });
        gl.enable(gl.DEPTH_TEST);
        paint("strap", IDENTITY, common);

        // Le mousqueton suit la droite entre le bout du cordon et la fente
        const hole = rig.worldOf(rig.hole), y = norm(sub(rig.nodes[COUNT - 1].p, hole));
        const x = norm(sub(side, y.map((c) => c * dot(side, y))));
        paint("metal", basis(x, y, cross(x, y), hole), common);

        paint("edge", model, common);
        // Une seule face est visible à la fois
        const [face, mirror] = facing[2] * (DEPTH - rig.card.p[2]) + facing[0] * (L.cx - rig.card.p[0]) + facing[1] * (L.cy - rig.card.p[1]) > 0 ? ["front", 1] : ["back", -1];
        const [fx, fy, size] = foils[face], iw = L.width - 2 * L.border, ih = L.height - 2 * L.border;
        bind(portrait, tex[face]);
        paint(face, model, common, (u) => {
            gl.uniform3f(u.uFoil, (fx - 0.5) * iw * mirror, (0.5 - fy) * ih, size * ih);
            gl.uniform2f(u.uSlot, L.slotW, L.height / 2 - L.slot);
            gl.uniform1f(u.uReveal, reveal);
        });
    };

    return {
        layout, resize, draw, print,
        clear() {
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        },
        destroy() {
            free();
            [portrait, ...Object.values(tex)].forEach((t) => gl.deleteTexture(t));
            Object.values(looks).forEach(({ p }) => gl.deleteProgram(p));
        },
    };
}
