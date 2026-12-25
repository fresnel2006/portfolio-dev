// Les morceaux d'interface en volume qui flottent dans le tourbillon : fenêtre, téléphone, chevrons du code, interrupteur, base de données.
import { GAP, clamp, mix, mul, pose, smooth } from "./camera.js";

// ─── Formes simples : position, normale, uv ──────────────────────────────────

const face = (out, n, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) out.push(...p, ...n, 0.5, 0.5); };

// Un cube posé sur y = 0
function box() {
    const o = [], h = 0.5;
    face(o, [0, 0, 1], [-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h]);
    face(o, [0, 0, -1], [-h, 0, -h], [h, 0, -h], [h, 1, -h], [-h, 1, -h]);
    face(o, [1, 0, 0], [h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h]);
    face(o, [-1, 0, 0], [-h, 0, h], [-h, 0, -h], [-h, 1, -h], [-h, 1, h]);
    face(o, [0, 1, 0], [-h, 1, h], [h, 1, h], [h, 1, -h], [-h, 1, -h]);
    face(o, [0, -1, 0], [-h, 0, h], [h, 0, h], [h, 0, -h], [-h, 0, -h]);
    return o;
}

// Un disque épais, face vers nous
function disc(thick) {
    const o = [], z = thick / 2, steps = 40, at = (r, t, y) => [r * Math.cos(t), r * Math.sin(t), y];
    for (let k = 0; k < steps; k++) {
        const s = (k / steps) * Math.PI * 2, e = ((k + 1) / steps) * Math.PI * 2;
        face(o, [0, 0, 1], at(0, s, z), at(1, s, z), at(1, e, z), at(0, e, z));
        face(o, [0, 0, -1], at(0, s, -z), at(1, s, -z), at(1, e, -z), at(0, e, -z));
        face(o, at(1, (s + e) / 2, 0), at(1, s, -z), at(1, e, -z), at(1, e, z), at(1, s, z));
    }
    return o;
}

// ─── Assemblages : [forme, teinte, matrice] ──────────────────────────────────

// Teintes : 0 la couleur du moment, 1 presque blanc, 2 foncé
const local = (x, y, z, sx, sy, sz, turn = 0) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    return new Float32Array([sx * c, sx * s, 0, 0, -sy * s, sy * c, 0, 0, 0, 0, sz, 0, x, y, z, 1]);
};
const coin = (tint, x, y, z, r, deep) => ["disc", tint, local(x, y, z, r, r, deep)];
// Un trait épais aux bouts ronds, d'un point à l'autre
const bar = (tint, [x, y], [a, b], wide = 0.2, deep = 0.3) => [
    ["box", tint, local(x, y, 0, wide, Math.hypot(a - x, b - y), deep, Math.atan2(b - y, a - x) - Math.PI / 2)],
    coin(tint, x, y, 0, wide / 2, deep), coin(tint, a, b, 0, wide / 2, deep),
];

const MODELS = {
    // Une page web : la barre et ses trois points, une image, des lignes de texte
    window: (time) => [
        ["box", 2, local(0, -0.72, 0, 2, 1.16, 0.14)],
        ["box", 0, local(0, 0.44, 0, 2, 0.28, 0.18)],
        ...[0, 1, 2].map((i) => coin(1, -0.84 + i * 0.16, 0.58, 0.08, 0.05, 0.06)),
        ["box", 0, local(-0.48, -0.56, 0.1, 0.78, 0.84, 0.1)],
        ...[0.8, 0.8, 0.8].map((wide, i) => ["box", 1, local(0.52, 0.12 - i * 0.3, 0.09, wide * (0.72 + 0.28 * Math.sin(time * 0.9 + i * 1.6)), 0.13, 0.08)]),
    ],
    // Les chevrons d'une balise
    code: () => [
        ...bar(0, [-0.95, 0], [-0.5, 0.5]), ...bar(0, [-0.95, 0], [-0.5, -0.5]),
        ...bar(1, [-0.17, -0.66], [0.17, 0.66]),
        ...bar(0, [0.95, 0], [0.5, 0.5]), ...bar(0, [0.95, 0], [0.5, -0.5]),
    ],
    // Un téléphone : le titre, et des cartes qui s'allument l'une après l'autre
    phone: (time) => {
        const lit = Math.floor(time * 0.7) % 3;
        return [
            ["box", 2, local(0, -1, 0, 1.06, 2, 0.17)],
            ["box", 0, local(0, 0.58, 0.09, 0.86, 0.26, 0.06)],
            ...[0, 1, 2].map((i) => ["box", i === lit ? 1 : 0, local(0, 0.1 - i * 0.42, 0.09, 0.86, 0.32, i === lit ? 0.12 : 0.06)]),
            coin(1, 0, -0.88, 0.08, 0.055, 0.06),
        ];
    },
    // Un interrupteur qui bascule
    toggle: (time) => {
        const on = smooth(-0.35, 0.35, Math.sin(time * 0.9)), tint = on > 0.5 ? 0 : 2;
        return [
            coin(tint, -0.5, 0, 0, 0.46, 0.24), coin(tint, 0.5, 0, 0, 0.46, 0.24), ["box", tint, local(0, -0.46, 0, 1, 0.92, 0.24)],
            coin(1, mix(-0.5, 0.5, on), 0, 0.12, 0.35, 0.2),
        ];
    },
    base: () => [0, 1, 2].map((i) => ["disc", i === 2 ? 1 : 0, new Float32Array([0.72, 0, 0, 0, 0, 0, 0.36, 0, 0, 0.72, 0, 0, 0, (i - 1) * 0.5, 0, 1])]),
};

// ─── Dans le tourbillon ──────────────────────────────────────────────────────

const ORDER = ["window", "code", "phone", "toggle", "base"], SPAN = 24;

export function createPieces(gl, mesh, phone) {
    const make = (list) => mesh(new Float32Array(list), [3, 3, 2]);
    const shapes = { box: make(box()), disc: make(disc(1)) };
    const count = phone ? 5 : 9;
    const items = Array.from({ length: count }, (_, i) => ({ model: ORDER[i % ORDER.length], z: (i * SPAN) / count, turn: i * 2.4, wide: 0.88 + 0.3 * ((i * 0.618) % 1), pace: i % 2 ? 1 : -1 }));

    const plain = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, plain);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

    const tones = (light) => [light, light.map((c) => mix(c, 1, 0.78)), light.map((c) => c * 0.45)];
    const model = (u, M, name, time, tints, power) => {
        gl.uniform1f(u.uPower, clamp(power));
        gl.depthMask(power > 0.5);
        for (const [shape, tint, part] of MODELS[name](time)) {
            gl.uniform3fv(u.uLight, tints[tint]);
            gl.uniformMatrix4fv(u.uM, false, mul(M, part));
            gl.bindVertexArray(shapes[shape].vao);
            gl.drawArrays(gl.TRIANGLES, 0, shapes[shape].count);
        }
    };

    // Ceux d'un arrêt : ils arrivent du fond en tournant, se balancent à leur place, puis passent à côté de nous
    function place(u, { L, spots, first, d, clock, light, power, back }) {
        gl.bindTexture(gl.TEXTURE_2D, plain);
        gl.uniform1f(u.uBack, 1);
        spots.forEach(({ x, y, size }, n) => {
            const i = first + n, a = Math.abs(d), way = x < 0 ? -1 : 1, time = clock + i;
            const px = d < 0 ? x + 1.6 * Math.sin(a * 3) * way : x + 2.4 * a * way, py = y + 0.035 * Math.sin(time * 0.9) + (d < 0 ? 1.1 : 0.5) * a;
            const M = pose({
                x: px, y: py, z: -L.far + (d < 0 ? -GAP * 0.8 : GAP * 0.4) * a - back,
                yaw: 0.5 * Math.sin(time * 0.6) - way * 0.25 + d * 5, pitch: 0.2 + 0.1 * Math.sin(time * 0.5), roll: 0.07 * Math.sin(time * 0.45), size: size * 0.92,
            });
            model(u, M, ORDER[i % ORDER.length], time, tones(light), power);
        });
        gl.uniform3fv(u.uLight, light);
    }

    // Ceux qui dérivent avec le tourbillon.
    // zones : le texte et la capture de l'arrêt (centre, demi-tailles). Rien ne passe devant eux pendant la lecture.
    function drift(u, { L, travel, spin, bend, calm, clock, light, zones, power }) {
        const tints = tones(light);
        gl.bindTexture(gl.TEXTURE_2D, plain);
        gl.uniform1f(u.uBack, 1);
        items.forEach((it, i) => {
            const depth = 1.6 + ((((it.z - travel) % SPAN) + SPAN) % SPAN), far = Math.max(depth - L.far, 0) ** 2 * 0.004;
            const angle = it.turn + spin * 0.35, x = bend[0] * far + (L.tall ? 1.3 : 2.9) * it.wide * Math.cos(angle), y = bend[1] * far + (L.tall ? 2.4 : 1.5) * it.wide * Math.sin(angle);
            const size = (L.tall ? 0.34 : 0.46), reach = (size * 1.1 * L.focal) / depth, px = (x * L.focal * L.H) / L.W / depth, py = (y * L.focal) / depth;
            if (Math.abs(px) > 1 + reach || Math.abs(py) > 1 + reach) return;
            let show = power * smooth(2.2, 3.6, depth) * (1 - smooth(SPAN * 0.62, SPAN * 0.98, depth));
            for (const [cx, cy, w, h] of zones) {
                const over = Math.max(Math.abs(px - cx) - w - reach * 0.55, Math.abs(py - cy) - h - reach);
                show *= mix(1, smooth(-0.04, 0.06, over), calm);
            }
            if (show < 0.01) return;
            const M = pose({ x, y, z: -depth, yaw: it.pace * (0.55 * Math.sin(clock * 0.45 + i) + 0.35), pitch: 0.24 + 0.14 * Math.sin(clock * 0.5 + i * 2), roll: 0.14 * Math.sin(clock * 0.4 + i * 1.7), size });
            model(u, M, it.model, clock + i, tints, show);
        });
    }

    return { place, drift };
}
