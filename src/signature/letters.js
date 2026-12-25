// Les lettres de FRESNEL, taillées en volume à partir du tracé de Poppins Black (OFL) : [avance, tracé].
// Le tracé tourne dans le sens des aiguilles d'une montre : la matière est toujours à droite.
const TRACE = {
    F: [575, "M550 708L550 532L272 532L272 434L472 434L472 267L272 267L272 0L50 0L50 708Z"],
    R: [670, "M406 0L273 254L272 254L272 0L50 0L50 708L380 708Q466 708 527 677.5Q588 647 618.5 594.5Q649 542 649 476Q649 405 609.5 350Q570 295 496 271L650 0ZM272 402L360 402Q392 402 408 416.5Q424 431 424 462Q424 490 407.5 506Q391 522 360 522L272 522Z"],
    E: [556, "M272 531L272 444L492 444L492 277L272 277L272 177L522 177L522 0L50 0L50 708L522 708L522 531Z"],
    S: [625, "M28 227L264 227Q269 166 318 166Q336 166 348.5 174.5Q361 183 361 201Q361 226 334 241.5Q307 257 250 277Q182 301 137.5 324Q93 347 61 391Q29 435 30 504Q30 573 65.5 621.5Q101 670 162.5 695Q224 720 301 720Q431 720 507.5 660Q584 600 588 491L349 491Q348 521 334 534Q320 547 300 547Q286 547 277 537.5Q268 528 268 511Q268 487 294.5 471.5Q321 456 379 434Q446 409 489.5 386Q533 363 565 322Q597 281 597 219Q597 154 565 102.5Q533 51 472 22Q411 -7 327 -7Q200 -7 117.5 52.5Q35 112 28 227Z"],
    N: [779, "M729 0L507 0L272 356L272 0L50 0L50 708L272 708L507 346L507 708L729 708Z"],
    L: [506, "M272 168L486 168L486 0L50 0L50 708L272 708Z"],
};
const HIGH = 708, CURVE = 7, SIDE = 50;

// Chaque contour devient une suite de petits côtés : deux points, et vers où regarde la tranche à chaque bout
function outline(path, middle) {
    return path.split("M").slice(1).map((part) => {
        const words = part.match(/[LQZ]|-?[\d.]+/g), sides = [];
        const point = (i) => [(words[i] - middle) / HIGH, words[i + 1] / HIGH];
        const start = point(0);
        let at = start, i = 2;
        const go = (to, n0, n1 = n0) => { sides.push({ a: at, b: to, na: n0, nb: n1 }); at = to; };
        const out = ([x0, y0], [x1, y1]) => { const l = Math.hypot(x1 - x0, y1 - y0); return [(y0 - y1) / l, (x1 - x0) / l]; };
        while (i < words.length) {
            const kind = words[i++];
            if (kind === "L") { const to = point(i); i += 2; go(to, out(at, to)); }
            else if (kind === "Z") { if (Math.hypot(at[0] - start[0], at[1] - start[1]) > 1e-6) go(start, out(at, start)); }
            else {
                const from = at, by = point(i), to = point(i + 2), mixed = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
                i += 4;
                const cut = (t) => [mixed(from, by, t), mixed(by, to, t)];
                for (let k = 0; k < CURVE; k++) {
                    const [p0, q0] = cut(k / CURVE), [p1, q1] = cut((k + 1) / CURVE);
                    go(mixed(p1, q1, (k + 1) / CURVE), out(p0, q0), out(p1, q1));
                }
            }
        }
        return sides;
    });
}

// Découpe une face en triangles, oreille par oreille. Le trou du R est d'abord relié au bord.
function triangles(rings) {
    let [ring, ...holes] = rings.map((r) => r.map(([x, y], i) => ({ x, y, i })));
    let from = 0;
    for (const r of [ring, ...holes]) { for (const p of r) p.i += from; from += r.length; }
    for (const hole of holes) {
        let best = [Infinity];
        ring.forEach((p, i) => hole.forEach((q, j) => { const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2; if (d < best[0]) best = [d, i, j]; }));
        const [, i, j] = best;
        ring = [...ring.slice(0, i + 1), ...hole.slice(j), ...hole.slice(0, j + 1), ...ring.slice(i)];
    }
    const area = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), index = [];
    const inside = (p, a, b, c) => area(a, b, p) < 0 && area(b, c, p) < 0 && area(c, a, p) < 0;
    while (ring.length > 3) {
        const n = ring.length;
        let cut = -1, best = Infinity;
        for (let i = 0; i < n; i++) {
            const a = ring[(i + n - 1) % n], b = ring[i], c = ring[(i + 1) % n], long = (a.x - c.x) ** 2 + (a.y - c.y) ** 2;
            if (long < best && area(a, b, c) < 0 && !ring.some((p) => inside(p, a, b, c))) { cut = i; best = long; }
        }
        if (cut < 0) cut = ring.findIndex((b, i) => area(ring[(i + n - 1) % n], b, ring[(i + 1) % n]) <= 1e-9);
        if (cut < 0) break;
        index.push(ring[(cut + n - 1) % n].i, ring[cut].i, ring[(cut + 1) % n].i);
        ring.splice(cut, 1);
    }
    index.push(...ring.map((p) => p.i));
    return index;
}

// Une lettre en volume : deux faces, des arêtes polies et une tranche. Sommets : position, orientation.
function solid(path, middle, deep, bevel) {
    const contours = outline(path, middle), verts = [], index = [];
    const steps = [90, 60, 30, 0, 0, -30, -60, -90].map((deg, k) => {
        const a = (deg * Math.PI) / 180;
        return { inset: bevel * (1 - Math.cos(a)), z: (k < 4 ? 1 : -1) * (deep - bevel) + bevel * Math.sin(a), out: Math.cos(a), up: Math.sin(a) };
    });
    // Le retrait au coin, pour que l'arête garde la même largeur partout
    const corner = (n, m) => { const k = 1 + n[0] * m[0] + n[1] * m[1]; return [(n[0] + m[0]) / k, (n[1] + m[1]) / k]; };
    const faces = contours.map((sides) => sides.map((side, i) => {
        const before = sides[(i + sides.length - 1) % sides.length], after = sides[(i + 1) % sides.length];
        const ma = corner(before.nb, side.na), mb = corner(side.nb, after.na), o = verts.length / 6;
        for (const { inset, z, out, up } of steps) {
            verts.push(side.a[0] - ma[0] * inset, side.a[1] - ma[1] * inset, z, side.na[0] * out, side.na[1] * out, up);
            verts.push(side.b[0] - mb[0] * inset, side.b[1] - mb[1] * inset, z, side.nb[0] * out, side.nb[1] * out, up);
        }
        for (let k = 0; k < steps.length - 1; k++) { const p = o + k * 2; index.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
        return [side.a[0] - ma[0] * bevel, side.a[1] - ma[1] * bevel];
    }));
    const cover = triangles(faces);
    for (const s of [1, -1]) {
        const o = verts.length / 6;
        for (const [x, y] of faces.flat()) verts.push(x, y, deep * s, 0, 0, s);
        for (const i of cover) index.push(o + i);
    }
    return { verts, index };
}

// Le mot : la forme de chaque lettre, et où elle est plantée. La hauteur d'une capitale vaut 1.
export function carve(word, { deep = 0.14, bevel = 0.02, track = 0 } = {}) {
    const forms = new Map(), letters = [];
    let x = 0;
    for (const char of word) {
        const [wide, path] = TRACE[char], xs = path.match(/-?[\d.]+ -?[\d.]+/g).map((p) => parseFloat(p));
        const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
        if (!forms.has(char)) forms.set(char, solid(path, middle, deep, bevel));
        letters.push({ char, x: x + middle / HIGH });
        x += wide / HIGH + track;
    }
    const half = (x - track - (SIDE * 2) / HIGH) / 2;
    for (const it of letters) it.x -= half + SIDE / HIGH;
    return { forms, letters, half };
}
