// Les formes de la scène, calculées une fois : [sommets, dispositions, triangles].
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

// Une plaque aux coins arrondis
export function slab() {
    const around = [], v = [], ix = [], STEP = 6;
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([x, y], q) => {
        for (let k = 0; k <= STEP; k++) { const a = (q + k / STEP) * TAU / 4; around.push([x, y, Math.cos(a), Math.sin(a)]); }
    });
    const n = around.length;
    for (const [inset, side] of [[1, 1], [0, 1], [0, -1], [1, -1]]) for (const p of around) v.push(...p, inset, side);
    for (let r = 0; r < 3; r++) for (let k = 0; k < n; k++) {
        const a = r * n + k, b = r * n + ((k + 1) % n);
        ix.push(a, b, a + n, b, b + n, a + n);
    }
    for (const [row, side] of [[0, 1], [3, -1]]) {
        const center = v.length / 6;
        v.push(0, 0, 0, 0, 1, side);
        for (let k = 0; k < n; k++) { const edge = [row * n + k, row * n + ((k + 1) % n)]; ix.push(center, ...(side > 0 ? edge : edge.reverse())); }
    }
    return [v, [2, 2, 2], ix];
}

// Un tore, ou un arc de tore, autour de l'axe s
export function torus(big, small, from = 0, to = TAU, U = 120, V = 16) {
    const v = [], ix = [];
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
        const a = mix(from, to, i / U), b = (j / V) * TAU, r = big + small * Math.cos(b), out = Math.cos(b);
        v.push(small * Math.sin(b), Math.cos(a) * r, Math.sin(a) * r, Math.sin(b), Math.cos(a) * out, Math.sin(a) * out, i / U, j / V);
    }
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    return [v, [3, 3, 2], ix];
}

// Un cube aux arêtes coupées, faces bien nettes
export function chamfer(cut = 0.2) {
    const v = [], ix = [], i = 1 - cut, S = [-1, 1];
    const face = (points, n) => {
        const o = v.length / 6;
        points.forEach((p) => v.push(...p, ...n));
        for (let k = 1; k < points.length - 1; k++) ix.push(o, o + k, o + k + 1);
    };
    const at = (axis, ...values) => { const p = [0, 0, 0]; values.forEach((x, k) => { p[(axis + k) % 3] = x; }); return p; };
    for (const axis of [0, 1, 2]) for (const s of S) {
        face([at(axis, s, -i, -i), at(axis, s, i, -i), at(axis, s, i, i), at(axis, s, -i, i)], at(axis, s, 0, 0));
        for (const t of S) face([at(axis, s, t * i, -i), at(axis, s * i, t, -i), at(axis, s * i, t, i), at(axis, s, t * i, i)], at(axis, s * 0.707, t * 0.707, 0));
    }
    for (const x of S) for (const y of S) for (const z of S) face([[x, y * i, z * i], [x * i, y, z * i], [x * i, y * i, z]], [x * 0.577, y * 0.577, z * 0.577]);
    return [v, [3, 3], ix];
}

// Un ruban : le long (0 à 1), puis les deux bords
export const strip = (steps) => [Array.from({ length: (steps + 1) * 2 }, (_, i) => [(i >> 1) / steps, (i % 2) * 2 - 1]).flat(), [2]];

// Une foule de grains : départ, angle et rayon dans le tourbillon, hasard, puis la ligne et la couche après l'anneau.
// Chacun prend la ligne la plus proche de sa sortie : aucune trajectoire n'en croise une autre.
export function crowd(count, rows, layers, columns = 0) {
    const grains = Array.from({ length: count }, (_, i) => {
        const near = (Math.random() + Math.random() + Math.random()) / 1.5 - 1;       // serrés autour de trois bras
        const a = ((i % 3) / 3) * TAU + near * 1.2, r = 0.06 + 0.92 * Math.sqrt(Math.random());
        return { a, r, t: Math.random(), w: Math.random(), up: Math.sin(a) * r, front: Math.cos(a) * r };
    }).sort((p, q) => p.up - q.up);
    const data = [], slots = Array.from({ length: columns }, (_, i) => i);
    for (let row = 0; row < rows; row++) {
        const line = grains.slice(Math.round((row * count) / rows), Math.round(((row + 1) * count) / rows)).sort((p, q) => q.front - p.front);
        // Les signes ont chacun leur case : ils ne se chevauchent jamais
        if (columns) for (let k = columns - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [slots[k], slots[j]] = [slots[j], slots[k]]; }
        line.forEach((g, k) => {
            const layer = Math.floor((k / line.length) * layers);
            data.push(columns ? slots[k % columns] / columns : g.t, g.a, g.r, g.w, ((row + (layer + 0.5) / layers) / rows) * 2 - 1, layer);
        });
    }
    return data;
}
