// Physique du badge : un cordon (chaîne de points) et une carte rigide accrochée au bout.
// Méthode XPBD à petits pas : stable même quand on tire très fort.
// Repère : x vers la droite, y vers le haut, z vers le visiteur, unité = pixel CSS.

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Rotation d'un vecteur par un quaternion [x, y, z, w]
export const rotate = (q, v) => {
    const t = cross(q, v);
    return add(add(v, t, 2 * q[3]), cross(q, t), 2);
};
const unrotate = (q, v) => rotate([-q[0], -q[1], -q[2], q[3]], v);

// Fait tourner un quaternion de w * k
const spin = (q, w, k) => {
    const [x, y, z, s] = q, h = k / 2;
    const r = [
        x + h * (w[0] * s + w[1] * z - w[2] * y),
        y + h * (w[1] * s + w[2] * x - w[0] * z),
        z + h * (w[2] * s + w[0] * y - w[1] * x),
        s - h * (w[0] * x + w[1] * y + w[2] * z),
    ];
    const l = Math.hypot(...r);
    return r.map((c) => c / l);
};

export const COUNT = 14;       // points du cordon
const STEP = 1 / 600;
const GRAVITY = 7200;
const NODE_W = 20;             // masse inverse d'un point (la carte pèse 1)
const MAX_STRETCH = 1.2;
const SPARE = 250;             // réserve de cordon, derrière la barre du haut

export function createRig({ anchor, drop, link, width, height, slot }) {
    const nodes = Array.from({ length: COUNT }, () => ({ p: [0, 0, 0], q: [0, 0, 0], v: [0, 0, 0] }));
    const card = { p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0] };
    const hole = [0, height / 2 - slot, 0];
    const invI = [12 / height ** 2, 12 / width ** 2, 12 / (width ** 2 + height ** 2)];
    let seg = (drop - link) / (COUNT - 1);
    let stretch = 1, stretchV = 0, left = 0, time = 0;

    const rig = {
        nodes, card, hole,
        twist: 0,            // torsion du cordon (rad), déroulée
        face: 0,             // 0 : recto, PI : verso
        tilt: [0, 0],        // inclinaison demandée par la souris
        grab: null,          // { node } ou { local }, et target
        axis: [0, -1, 0],
        breeze: 1,
        calm: 1,             // frein du balancement : plus haut pendant que le badge rejoint sa place
        steady: 2.6,         // frein de la rotation : plus haut, le badge se stabilise plus vite
    };

    const invInertia = (v) => {
        const l = unrotate(card.q, v);
        return rotate(card.q, [l[0] * invI[0], l[1] * invI[1], l[2] * invI[2]]);
    };
    const worldOf = (local) => add(card.p, rotate(card.q, local));
    rig.worldOf = worldOf;
    rig.localOf = (world) => unrotate(card.q, sub(world, card.p));

    // Pousse un point de la carte le long de n en respectant sa masse et son inertie
    const pushCard = (arm, n, amount) => {
        card.p = add(card.p, n, amount);
        card.q = spin(card.q, invInertia(cross(arm, n)), amount);
    };

    const solve = (h) => {
        const rest = seg * stretch;
        for (let i = 0; i < COUNT - 1; i++) {
            const a = nodes[i], b = nodes[i + 1], d = sub(b.p, a.p), l = len(d);
            if (l > rest) {
                const wa = i ? NODE_W : 0, k = (l - rest) / l / (wa + NODE_W);
                if (i) a.p = add(a.p, d, k * wa);
                b.p = add(b.p, d, -k * NODE_W);
            }
            // Le tissu résiste un peu au pliage
            if (i < COUNT - 2) {
                const c = nodes[i + 2], e = sub(c.p, a.p), m = len(e) || 1, min = rest * 1.72;
                if (m < min) {
                    const s = ((min - m) / m) * 0.012;
                    if (i) a.p = add(a.p, e, -s);
                    c.p = add(c.p, e, s);
                }
            }
        }
        // Mousqueton : longueur fixe entre le bout du cordon et la fente de la carte
        const end = nodes[COUNT - 1], arm = rotate(card.q, hole);
        const d = sub(add(card.p, arm), end.p), l = len(d) || 1, n = [d[0] / l, d[1] / l, d[2] / l];
        const rn = cross(arm, n), k = (l - link) / (1 + dot(rn, invInertia(rn)) + NODE_W);
        end.p = add(end.p, n, k * NODE_W);
        pushCard(arm, n, -k);

        const g = rig.grab;
        if (g?.node) {
            const o = nodes[g.node];
            o.p = add(o.p, sub(g.target, o.p), 0.35);
        } else if (g) {
            const r = rotate(card.q, g.local), e = sub(g.target, add(card.p, r)), m = len(e);
            if (m > 0.01) {
                const u = [e[0] / m, e[1] / m, e[2] / m], ru = cross(r, u);
                pushCard(r, u, m / (1 + dot(ru, invInertia(ru)) + 1 / (5000 * h * h)));
            }
        }
    };

    const step = (h) => {
        time += h;
        const held = Boolean(rig.grab);
        const wind = rig.breeze * (Math.sin(time * 0.9) + Math.sin(time * 1.7 + 1)) * 70;
        const air = Math.exp(-h * 0.9);
        for (let i = 0; i < COUNT; i++) {
            const o = nodes[i];
            o.q = o.p;
            if (!i) continue;
            o.v = [o.v[0] * air, (o.v[1] - GRAVITY * h) * air, o.v[2] * air];
            o.p = add(o.p, o.v, h);
        }
        const drag = Math.exp(-h * (held ? 7 : rig.calm));
        card.v = [(card.v[0] + wind * h) * drag, (card.v[1] - GRAVITY * h) * drag, card.v[2] * drag * Math.exp(-h * 0.8)];
        // Le cordon tordu ramène la carte vers la face demandée
        const about = dot(card.w, rig.axis);
        const want = rig.face + rig.tilt[0] + rig.breeze * Math.sin(time * 0.6) * 0.07;
        const pull = -(held ? 14 : 34) * Math.max(-4, Math.min(4, rig.twist - want)) - (held ? 5 : rig.steady) * about;
        card.w = add(card.w, rig.axis, pull * h);
        card.w = add(card.w, rotate(card.q, [1, 0, 0]), rig.tilt[1] * 26 * h);
        const calm = Math.exp(-h * (held ? 5 : 1.1));
        card.w = card.w.map((c) => c * calm);
        rig.twist += about * h;

        const p0 = card.p, q0 = card.q;
        card.p = add(card.p, card.v, h);
        card.q = spin(card.q, card.w, h);

        solve(h);
        solve(h);

        for (let i = 1; i < COUNT; i++) nodes[i].v = sub(nodes[i].p, nodes[i].q).map((c) => c / h);
        card.v = sub(card.p, p0).map((c) => c / h);
        // Vitesse de rotation déduite de l'écart entre les deux orientations
        const [ax, ay, az, aw] = card.q, bx = -q0[0], by = -q0[1], bz = -q0[2], bw = q0[3];
        const s = aw * bw - ax * bx - ay * by - az * bz < 0 ? -2 / h : 2 / h;
        card.w = [
            (aw * bx + ax * bw + ay * bz - az * by) * s,
            (aw * by - ax * bz + ay * bw + az * bx) * s,
            (aw * bz + ax * by - ay * bx + az * bw) * s,
        ];
        const vmax = 9000, wmax = 26, vl = len(card.v), wl = len(card.w);
        if (vl > vmax) card.v = card.v.map((c) => (c * vmax) / vl);
        if (wl > wmax) card.w = card.w.map((c) => (c * wmax) / wl);

        // Élasticité : le cordon s'allonge quand on tire, puis claque en revenant
        const goal = held ? reach() : 1;
        stretchV += ((goal - stretch) * (held ? 900 : 420) - stretchV * (held ? 50 : 13)) * h;
        stretch += stretchV * h;
    };

    const freeLength = (g) => (g.node ? seg * g.node : seg * (COUNT - 1) + link + len(sub(g.local, hole)));

    // De combien le cordon doit s'allonger pour suivre la main
    const most = () => Math.max(MAX_STRETCH, 1 + SPARE / (seg * (COUNT - 1) + link));
    const reach = () => {
        const far = len(sub(rig.grab.target, nodes[0].p));
        return Math.max(1, Math.min(most(), (far / freeLength(rig.grab)) * 1.02));
    };

    // Garde la cible à une distance que le cordon peut atteindre
    rig.limit = (target) => {
        const d = sub(target, nodes[0].p), l = len(d), max = freeLength(rig.grab) * (most() + 0.03);
        return l > max ? add(nodes[0].p, d, max / l) : target;
    };

    rig.advance = (dt) => {
        left = Math.min(left + dt, 0.05);
        while (left >= STEP) { step(STEP); left -= STEP; }
    };

    const place = (cardY, z = 0) => {
        card.p = [anchor[0], cardY, z];
        card.v = [0, 0, 0];
        card.w = [0, 0, 0];
        const top = add(worldOf(hole), [0, link, 0]);
        nodes.forEach((o, i) => {
            o.p = add(anchor, sub(top, anchor), i / (COUNT - 1));
            o.v = [0, 0, 0];
        });
    };

    // Au repos, la fente doit tomber exactement où la mise en page l'attend
    const settle = () => {
        const goalY = anchor[1] - drop;
        rig.breeze = 0;
        place(goalY - hole[1]);
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < 260; i++) {
                step(STEP);
                nodes.forEach((o) => { o.v = o.v.map((c) => c * 0.8); });
                card.v = card.v.map((c) => c * 0.8);
            }
            seg += (worldOf(hole)[1] - goalY) / (COUNT - 1);
        }
        place(goalY - hole[1]);
        rig.breeze = 1;
    };

    // Entrée : le cordon se déroule depuis le haut et le badge descend en se balançant un peu
    rig.fall = (face = 0) => {
        rig.face = face;
        rig.twist = face - 0.7;
        card.q = spin([0, Math.sin(-rig.twist / 2), 0, Math.cos(rig.twist / 2)], [0, 0, 1], 0.1);
        stretch = 0.08;
        place(anchor[1] - link - seg * (COUNT - 1) * stretch - hole[1]);
        card.v = [90, 0, 0];
    };

    // Reprend le mouvement en cours d'un autre badge (la page a bougé pendant l'ouverture)
    rig.adopt = (old) => {
        nodes.forEach((o, i) => { o.p = old.nodes[i].p; o.v = old.nodes[i].v; });
        Object.assign(card, old.card);
        Object.assign(rig, { twist: old.twist, face: old.face, axis: old.axis, steady: old.steady, calm: old.calm });
    };

    // Retourne le badge avec un vrai élan
    rig.flip = () => {
        const turn = rig.face ? -1 : 1;
        rig.face = rig.face ? 0 : Math.PI;
        card.w = add(card.w, rig.axis, turn * 9);
    };

    // Déplace tout le badge, ou seulement son point d'accroche (le reste suit en se balançant)
    rig.shift = (d) => {
        nodes.forEach((o) => { o.p = add(o.p, d); });
        card.p = add(card.p, d);
    };
    rig.hang = (d) => { nodes[0].p = add(anchor, d); };

    settle();
    return rig;
}
