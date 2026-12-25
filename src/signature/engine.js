// Le nom en bas de page : FRESNEL, comme la lentille des phares, taillé en anneaux dans du verre épais.
// Une lampe passe derrière et suit la souris : sa lumière se brise dans les anneaux, file entre les lettres et court sur le sol.
// Au-dessus, les logos des liens de contact ont pris du volume, éclairés par la même lampe.
// WebGL2, sans bibliothèque.
import { clamp, mix, smooth } from "../voyage/camera.js";
import { createFilm } from "../chain/film.js";
import { BRIGHT_F, DOWN_F, FULL_V, UP_F } from "../chain/shaders.js";
import { draw as picture } from "../logos.js";
import { inflate } from "../voyage/relief.js";
import { createPace, createTools, fit } from "../webgl.js";
import { carve } from "./letters.js";
import * as S from "./shaders.js";

const DIST = 5.2, FRONT = 0.14;                      // de l'oeil aux lettres, demi-épaisseur
const BACK = -1.25;                                  // la lampe, derrière les lettres
const FACE = 0.5;                                    // les logos, un peu devant les lettres
const MASK = [1024, 192];
const POINTS = 1.5e6;                                // jamais plus de points que cela, même sur un grand écran
const SWEEP = 1.9;                                   // secondes : le premier passage de la lampe

// name : la place du nom dans la page. title : le titre, qui prend la même lumière. links : { slot, logo }, la place de chaque logo.
export async function createSignature({ canvas, name, title, links, word = "FRESNEL", tint = [0.063, 0.725, 0.506], edge = [0.35, 0.62, 1], isDead }) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 absent");

    const { program, ready, idle, mesh, texture } = createTools(gl), full = (frag) => program(FULL_V, frag);
    const finish = {}, film = createFilm(gl, finish, { soft: 3, steps: 22 }), size = fit(canvas, canvas, 1, POINTS);
    if (size) film.size(size.w, size.h);
    const glass = program(S.GLASS_V, S.GLASS_F, ["aP", "aN"]), mask = program(S.MASK_V, S.MASK_F, ["aP", "aN"]);
    const floor = program(S.FLOOR_V, S.FLOOR_F, ["aP"]), lamp = program(S.LAMP_V, S.LAMP_F, ["aP"]);
    const logo = program(S.LOGO_V, S.LOGO_F, ["aP", "aN", "aUv"]);
    Object.assign(finish, { bright: full(BRIGHT_F), down: full(DOWN_F), up: full(UP_F), rays: full(S.AIR_F), final: full(S.FINAL_F) });
    if (!(await ready([glass, mask, floor, lamp, logo, ...Object.values(finish)], isDead))) return null;

    // ── Formes ───────────────────────────────────────────────────────────────

    const { forms, letters, half } = carve(word, { deep: FRONT, bevel: 0.022, track: 0.035 });
    const meshes = new Map([...forms].map(([char, { verts, index }]) => [char, mesh(verts, [3, 3], index)]));
    const plate = mesh([-1, -1, 1, -1, -1, 1, 1, 1], [2]);

    // La découpe du nom, vue par la lampe
    const cut = { tex: gl.createTexture(), fbo: gl.createFramebuffer(), w: MASK[0], h: MASK[1] };
    gl.bindTexture(gl.TEXTURE_2D, cut.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, ...MASK);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cut.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cut.tex, 0);

    await idle(8);
    if (isDead()) return null;

    // ── État ─────────────────────────────────────────────────────────────────

    let L = null, visible = false, dead = false, raf = 0, last = 0, clock = 0, fade = 0, time = -1, wave = -1, lead = 1, shown = null;
    const light = { x: -half - 1.6, y: 0.62, tx: 0, ty: 0.62, power: 0 }, eye = { x: 0, y: 0.8 };
    const mouse = { x: 0, y: 0.6, until: 0 };
    const turns = letters.map(() => ({ a: Math.PI / 2, v: 0 }));
    const pace = createPace(() => resize());
    const marks = links.map(({ slot, logo: kind }, i) => ({ slot, kind, link: slot.closest("a"), over: 0, held: false, show: 0, yaw: 0, v: 0, seed: i * 1.7 }));

    // Les logos prennent du volume l'un après l'autre, dans un fil à part. En attendant, ils restent dessinés à plat.
    (async () => {
        for (const it of marks) {
            const image = await picture(it.kind);
            if (dead) return;
            it.map = texture(image);
            const { verts, index } = await inflate(image, 60);
            if (dead) return;
            it.solid = mesh(verts, [3, 3, 2], index);
        }
    })().catch(() => { /* les logos dessinés dans la page restent */ });

    function resize() {
        const { W, H, w, h, dpr } = fit(canvas, canvas, pace.scale, POINTS) ?? {}, phone = W < 700;
        if (!W) return;
        film.size(w, h);
        // Le nom tient dans la largeur de la page, posé un peu au-dessus du bas de sa place
        const box = canvas.getBoundingClientRect(), place = name.getBoundingClientRect(), words = title.getBoundingClientRect();
        const unit = Math.min(((place.width * (phone ? 0.9 : 0.915)) / 2) / half, 330), near = DIST - FRONT;
        const fx = (unit * near * 2) / W, fy = (unit * near * 2) / H, base = (box.bottom - place.bottom + unit * (phone ? 0.5 : 0.24)) / H;
        const spots = marks.map(({ slot }) => { const r = slot.getBoundingClientRect(); return { x: ((r.left + r.width / 2 - box.left) / W) * 2 - 1, y: 1 - ((r.top + r.height / 2 - box.top) / H) * 2, size: r.width }; });
        const room = spots[0].size * 0.85, xs = spots.map((s) => s.x), ys = spots.map((s) => s.y), px = (v, side, all) => clamp(Math.round((v * 0.5 + 0.5) * all + side * room * dpr), 0, all);
        const x0 = px(Math.min(...xs), -1, w), y0 = px(Math.min(...ys), -1, h);
        L = {
            W, H, unit, w, h, fx, fy, base, near, spots, ring: Math.max(0.056, 8 / unit), middle: words.left + words.width / 2 - box.left,
            // Les seules zones où il y a des objets à lisser : le nom et son reflet, et les logos. En points : gauche, bas, largeur, hauteur.
            low: [0, 0, w, Math.min(Math.round((base * H + unit * 1.35) * dpr), h)],
            high: [x0, y0, px(Math.max(...xs), 1, w) - x0, px(Math.max(...ys), 1, h) - y0],
        };
    }

    // ── Dessin ───────────────────────────────────────────────────────────────

    const shift = () => [(eye.x * L.fx) / L.near, ((eye.y + lead) * L.fy) / L.near - 1 + L.base * 2];
    function common({ p, u }) {
        gl.useProgram(p);
        gl.uniform3fv(u.uTint, tint);
        gl.uniform3fv(u.uEdge, edge);
        gl.uniform3f(u.uEye, eye.x, eye.y + lead, DIST);
        gl.uniform3f(u.uLamp, light.x, light.y, BACK);
        gl.uniform2f(u.uLens, L.fx, L.fy);
        gl.uniform2f(u.uShift, ...shift());
        gl.uniform1f(u.uPower, light.power);
        gl.uniform1f(u.uRing, L.ring);
        return u;
    }
    function spell(prog, flips) {
        const u = common(prog);
        for (const flip of flips) {
            gl.uniform1f(u.uFlip, flip);
            letters.forEach(({ char, x }, i) => {
                const { vao, count } = meshes.get(char);
                gl.uniform3f(u.uPose, x, Math.cos(turns[i].a), Math.sin(turns[i].a));
                gl.bindVertexArray(vao);
                gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
            });
        }
    }
    function badges() {
        const u = common(logo), [sx, sy] = shift(), away = DIST - FACE;
        gl.uniform1i(u.uMap, 0);
        marks.forEach((it, i) => {
            if (!it.solid || it.show < 0.01) return;
            const { x, y, size } = L.spots[i], float = Math.sin(clock * 1.1 + it.seed);
            // Chaque logo reste au-dessus de son nom, quelle que soit la place de l'oeil
            const big = ((size * away) / (L.unit * L.near)) * (1 + 0.12 * it.over) * mix(0.6, 1, it.show);
            const yaw = it.yaw + 0.24 * Math.sin(clock * 0.6 + it.seed) + (1 - it.show) * 4, pitch = 0.12 * Math.sin(clock * 0.8 + it.seed * 2);
            const c = Math.cos(yaw), s = Math.sin(yaw), p = Math.cos(pitch), q = Math.sin(pitch);
            gl.uniformMatrix3fv(u.uTurn, false, [c, 0, -s, s * q, p, c * q, s * p, -q, c * p]);
            gl.uniform4f(u.uPlace, eye.x + ((x - sx) * away) / L.fx, eye.y + lead + ((y - sy) * away) / L.fy + float * 0.018 * big, FACE, big);
            gl.uniform1f(u.uOver, it.over);
            gl.uniform1f(u.uShow, it.show);
            gl.bindTexture(gl.TEXTURE_2D, it.map);
            gl.bindVertexArray(it.solid.vao);
            for (const side of [-1, 1]) {
                gl.uniform1f(u.uBack, side);
                gl.drawElements(gl.TRIANGLES, it.solid.count, gl.UNSIGNED_SHORT, 0);
            }
            if (!it.lit) { it.lit = true; it.slot.style.opacity = 0; }
        });
    }
    function draw() {
        if (!L || gl.isContextLost()) return;
        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, cut.fbo);
        gl.viewport(0, 0, ...MASK);
        gl.clearColor(1, 1, 1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        spell(mask, [1]);
        gl.bindTexture(gl.TEXTURE_2D, cut.tex);
        gl.generateMipmap(gl.TEXTURE_2D);

        film.begin();
        gl.clearColor(8 / 255, 8 / 255, 8 / 255, 1);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(...L.low);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        let u = common(glass);
        gl.uniform1f(u.uWave, wave);
        spell(glass, [-1]);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.SRC_ALPHA);
        gl.bindVertexArray(plate.vao);
        u = common(floor);
        gl.uniform1i(u.uMask, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        spell(glass, [1]);
        gl.scissor(...L.high);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        badges();
        gl.disable(gl.SCISSOR_TEST);
        film.light([L.low, L.high]);

        // La lumière s'ajoute ensuite. Les lettres sont redessinées pour la seule profondeur : la lampe passe derrière.
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.BLEND);
        gl.colorMask(false, false, false, false);
        spell(glass, [1]);
        gl.colorMask(true, true, true, true);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        u = common(lamp);
        gl.uniform1f(u.uHigh, L.h);
        gl.bindVertexArray(plate.vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.depthMask(true);
        film.end({ fade, air: { map: cut, set: () => { common(finish.rays); } } });

        // Le titre de la page prend la même lumière que le nom
        const lx = Math.round((((light.x - eye.x) * L.fx) / (DIST - BACK) + shift()[0] + 1) * 0.5 * L.W - L.middle);
        if (lx !== shown) title.style.setProperty("--x", `${shown = lx}px`);
    }

    function step(dt) {
        clock += dt;
        fade = Math.min(fade + dt * 1.8, 1);
        for (const it of marks) {
            it.over += ((it.held ? 1 : 0) - it.over) * (1 - Math.exp(-dt * 9));
            if (it.solid) it.show = Math.min(it.show + dt * 1.6, 1);
            // Au survol le logo fait un tour, puis revient de face
            it.v += ((it.held ? Math.PI * 2 : 0) - it.yaw) * 26 * dt - it.v * 7.5 * dt;
            it.yaw += it.v * dt;
        }
        if (time < 0) return;
        time += dt;
        light.power = Math.min(light.power + dt * 1.4, 1);
        if (wave >= 0) { wave += dt * 2.6; if (wave > half + 1.5) wave = -1; }
        const first = time < SWEEP, now = performance.now();
        if (first) {
            // La lampe traverse, et chaque lettre pivote à son passage
            const t = clamp(time / SWEEP);
            light.x = mix(-half - 1.6, half + 0.9, t * t * (3 - 2 * t));
            light.y = 0.62;
        } else {
            const held = now < mouse.until;
            light.tx = held ? mouse.x : 2.35 * Math.cos((time - SWEEP) * 0.42);
            light.ty = held ? mouse.y : 0.62 + 0.16 * Math.sin(clock * 0.7);
            const k = 1 - Math.exp(-dt * (held ? 7 : 2.2));
            light.x += (light.tx - light.x) * k;
            light.y += (light.ty - light.y) * k;
        }
        letters.forEach(({ x }, i) => {
            const it = turns[i], u = light.x - x, ahead = first && light.x < x + 0.15;
            const aim = ahead ? Math.PI / 2 : 0.5 * u * Math.exp(-u * u * 1.1);
            it.v += ((aim - it.a) * 46 - it.v * 8.5) * dt;
            it.a += it.v * dt;
        });
        const k = 1 - Math.exp(-dt * 3);
        eye.x += (light.x * 0.2 - eye.x) * k;
        eye.y += (0.8 + (light.y - 0.62) * 0.35 - eye.y) * k;
    }

    function frame(ms) {
        raf = 0;
        if (dead || !visible || gl.isContextLost()) return;
        const gap = ms - last, dt = clamp(gap / 1000, 0.001, 0.05);
        last = ms;
        pace.tick(ms, gap);
        const box = name.getBoundingClientRect();
        // L'oeil descend avec la page, et la lampe s'allume quand le nom est vraiment à l'écran
        lead = smooth(0, 1, (box.bottom - window.innerHeight) / box.height / 1.4) * 1.1;
        if (time < 0 && (window.innerHeight - box.top) / box.height > 0.5) time = 0;
        for (let left = dt; left > 0; left -= 0.012) step(Math.min(left, 0.012));
        draw();
        raf = requestAnimationFrame(frame);
    }
    const wake = () => {
        if (raf || dead || !visible) return;
        last = performance.now();
        pace.skip(last, 900);
        raf = requestAnimationFrame(frame);
    };
    function rest() {
        time = wave = -1;
        fade = light.power = 0;
        light.x = -half - 1.6;
        eye.x = 0;
        for (const it of turns) { it.a = Math.PI / 2; it.v = 0; }
    }

    const point = (e) => {
        const box = visible && canvas.getBoundingClientRect();
        if (!box || e.clientY < box.top - 40) return null;
        return { x: (e.clientX - box.left - box.width / 2) / L.unit, y: clamp((box.top + box.height * (1 - L.base) - e.clientY) / L.unit, 0.12, 1.1) };
    };
    const onMove = (e) => { const at = point(e); if (at) Object.assign(mouse, at, { until: performance.now() + 2600 }); };
    const onDown = (e) => { if (time > SWEEP && point(e)) wave = 0; };
    const holds = marks.flatMap((it) => {
        const on = () => { it.held = true; }, off = () => { it.held = false; };
        return [["pointerenter", on], ["pointerleave", off], ["focus", on], ["blur", off]].map(([type, fn]) => { it.link.addEventListener(type, fn); return () => it.link.removeEventListener(type, fn); });
    });
    const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible) rest(); wake(); }, { threshold: 0.02 });
    const sizes = new ResizeObserver(() => { if (!dead) { resize(); draw(); } });
    const onLost = (e) => e.preventDefault();
    const refit = () => { if (!dead) resize(); };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.fonts.addEventListener("loadingdone", refit);
    canvas.addEventListener("webglcontextlost", onLost);

    resize();
    draw();
    canvas.style.visibility = "visible";
    watch.observe(canvas);
    sizes.observe(canvas);

    return {
        destroy() {
            dead = true;
            cancelAnimationFrame(raf);
            watch.disconnect();
            sizes.disconnect();
            for (const release of holds) release();
            for (const it of marks) it.slot.style.opacity = "";
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerdown", onDown);
            document.fonts.removeEventListener("loadingdone", refit);
            canvas.removeEventListener("webglcontextlost", onLost);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
        },
    };
}
