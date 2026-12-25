// La visite en 3D : on avance au centre d'un tourbillon de particules, les écrans de mes applications en sortent un par un.
// À l'arrêt, la capture affichée est la vraie image de la page (nette quel que soit l'écran) ;
// le WebGL ne dessine que ce qui bouge autour. WebGL2, sans bibliothèque.
import { GAP, arrange, build, clamp, flight, lens, mix, mul, orbit, pose, smooth, widthOf } from "./camera.js";
import { glyph, inflate, letters, signs } from "./relief.js";
import {
    GLOW_F, GLOW_V, PIXEL_F, PIXEL_V, RIBBON_F, RIBBON_V, SCREEN_F, SCREEN_V,
    SIGN_F, SIGN_V, SOLID_F, SOLID_V, SWIRL_F, SWIRL_V, TEXT_F, TEXT_V,
} from "./shaders.js";
import { STOPS, TRACK, locate } from "./stops.js";
import { createPieces } from "./pieces.js";
import { createTools, fit, wait } from "../webgl.js";

const N = STOPS.length;
const LAYERS = 26;                          // tranches des lettres en relief
const GREEN = [16 / 255, 185 / 255, 129 / 255]; // l'accent du site
const SIGNS = "{}[]()<>/;=";                // les signes du code qui volent
const RIBBONS = 7, STEPS = 150;             // traits de lumière
const FAR = 3;                              // captures visibles d'avance au fond du tourbillon

// Image décodée hors du fil principal : le défilement n'attend jamais
const bitmap = async (src, premultiplyAlpha) => createImageBitmap(await (await fetch(src)).blob(), { premultiplyAlpha, colorSpaceConversion: "none" });

export async function createVoyage({ canvas, section, stage, captions, screens, onStop, isDead }) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 absent");
    // Sur une connexion lente la police arrive après : les chiffres en relief sont alors redessinés (refit)
    let lettered = false;
    const hasFont = async () => (await document.fonts.load("800 100px Poppins").catch(() => [])).length > 0;
    for (let n = 0; n < 8 && !lettered && !isDead(); n++) {
        lettered = await Promise.race([hasFont(), wait(200)]) === true;
        if (!lettered) await wait(100);
    }

    fit(canvas, stage);
    const { program, ready, idle, attributes, mesh, texture } = createTools(gl);
    const glow = program(GLOW_V, GLOW_F, ["aQ"]), swirl = program(SWIRL_V, SWIRL_F, ["aQ", "aS"]), screen = program(SCREEN_V, SCREEN_F, ["aQ"]);
    const pixel = program(PIXEL_V, PIXEL_F), solid = program(SOLID_V, SOLID_F, ["aP", "aN", "aUv"]), text = program(TEXT_V, TEXT_F, ["aQ"]);
    const ribbon = program(RIBBON_V, RIBBON_F), sign = program(SIGN_V, SIGN_F, ["aQ", "aS"]);
    if (!(await ready([glow, swirl, screen, pixel, solid, text, ribbon, sign], isDead))) return null;

    const corners = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
    const quad = mesh(corners, [2]), empty = gl.createVertexArray();

    // Le tourbillon : un petit rectangle répété, quatre nombres au hasard par particule
    const phone = window.innerWidth < 700, GRAINS = phone ? 9000 : 26000, GRID = phone ? [128, 72] : [224, 126], FIGURES = phone ? 110 : 260;
    const dust = mesh(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [2]);
    gl.bindVertexArray(dust.vao);
    attributes(Float32Array.from({ length: GRAINS * 4 }, Math.random), [4], 1, 1);
    gl.bindVertexArray(null);

    const figures = texture(signs(SIGNS)), pieces = createPieces(gl, mesh, phone);
    await idle(8);

    // ── État ─────────────────────────────────────────────────────────────────

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let L = null, world = null, now = null, dead = false, visible = false;
    let raf = 0, last = 0, clock = 0, spin = 0, scale = 1, current = -1, lastAt = 0, rush = 0;
    let origin = 0, scroll = window.scrollY;     // haut de la section, position du défilement
    // Quand le défilement s'arrête entre deux écrans, on termine le trajet : ahead est l'avance prise sur la page
    const rest = { real: 0, idle: 0, way: 1, ahead: 0, speed: 0, slow: true, lock: -1, from: 0, trips: 0, stop: 0, goal: null, touch: false };
    const pace = { slow: 0, n: 0, skip: performance.now() + 1500, wait: 4000, next: 0 };
    const busy = { shots: 0, icon: false }, icons = new Map();

    // Lettres : prêtes tout de suite. Captures et objets : chargés un peu avant d'y arriver.
    const items = [];
    const write = (number) => {
        const { canvas: drawn, ...size } = letters(number);
        return { text: texture(drawn), size };
    };
    for (const { number, page } of STOPS) {
        items.push({
            ...write(number),
            shot: page ? "" : "ok", on: 0, clear: 0, img: null,
        });
        await idle(8);
        if (isDead()) return null;
    }

    function resize(force) {
        const { W, H } = fit(canvas, stage, scale) ?? {};
        if (!W) return;
        origin = section.getBoundingClientRect().top + window.scrollY;
        if (!force && L && L.W === W && L.H === H) return;
        L = arrange(W, H, document.querySelector("header")?.offsetHeight ?? 73);
        captions.forEach((el, i) => { el.style.width = `${widthOf(L, STOPS[i])}px`; });
        world = build(L, items.map((it) => it.size), captions.map((el) => el.offsetHeight));
        screens.forEach((el, i) => {
            if (!el) return;
            const { left, top, width, height } = world[i].screen;
            Object.assign(el.style, { width: `${width}px`, height: `${height}px`, transform: `translate(${left}px, ${top}px)` });
        });
    }

    // ── Chargement, un peu avant d'y arriver ─────────────────────────────────

    async function fetchShot(i) {
        const item = items[i], { src } = STOPS[i].page, img = screens[i].firstElementChild;
        item.shot = "...";
        busy.shots++;
        try {
            img.src = src;
            img.decode().then(() => { item.img = img; }, () => {});
            const shot = await bitmap(src, "none");
            if (dead) return;
            item.map = texture(shot);
            item.shot = "ok";
        } catch {
            item.shot = "raté";
        } finally {
            busy.shots--;
        }
    }

    // Une icône devient un volume. Une seule à la fois : le calcul est long, mais à part.
    async function fetchIcon(cls) {
        const target = icons.get(cls);
        target.state = "...";
        busy.icon = true;
        try {
            const cut = await glyph(cls);
            if (dead) return;
            target.shape = texture(cut);
            const { verts, index, ratio } = await inflate(cut);
            if (dead) return;
            target.solid = mesh(verts, [3, 3, 2], index);
            target.ratio = ratio;
            target.state = "ok";
        } catch {
            target.state = "raté";
        } finally {
            busy.icon = false;
        }
    }

    function fetchNext(i, limit = N) {
        const order = [i, i + 1, i + 2, i - 1, ...items.keys()].filter((k) => items[k] && k < limit);
        if (busy.shots < (items[i].shot ? 1 : 2)) {
            const k = order.find((n) => !items[n].shot);
            if (k !== undefined) fetchShot(k);
        }
        if (busy.icon) return;
        for (const k of order) {
            for (const cls of STOPS[k].icons) {
                if (!icons.has(cls)) icons.set(cls, { state: "", on: 0 });
                if (!icons.get(cls).state) { fetchIcon(cls); return; }
            }
        }
    }

    // N'écrit dans la page que ce qui a changé
    const written = new Map();
    function put(el, key, value) {
        if (!written.has(el)) written.set(el, {});
        const known = written.get(el);
        if (known[key] === value) return;
        known[key] = value;
        el.style[key] = value;
    }

    // ── Une image ────────────────────────────────────────────────────────────

    function draw(dt) {
        const { i, t } = locate(now.u), ease = t * t * (3 - 2 * t), at = i + ease, going = Math.sin(Math.PI * t), calm = 1 - going;
        const ending = i === N - 1 ? t : 0, main = t > 0.5 && i < N - 1 ? i + 1 : i, here = world[main];
        const fade = (1 - smooth(0.35, 1, ending)) * (1 - smooth(0.3, 0.95, now.before)), still = now.before < 0.02;

        // Vitesse : étire les particules et fait tourner le tourbillon plus vite
        const speed = clamp((at - lastAt) / Math.max(dt, 0.004), -2.5, 2.5);
        lastAt = at;
        rush += (speed - rush) * Math.min(dt * 7, 1);
        spin += dt * (0.16 + 0.8 * Math.abs(rush));

        const aspect = L.W / L.H, twist = i % 2 ? 1 : -1;
        const PV = mul(lens(L.focal * (1 - 0.13 * going), aspect), pose({ x: 0, y: 0, z: 0, roll: twist * 0.16 * going * going }));
        const bend = [0.9 * Math.sin(at * 1.9 + clock * 0.07) + mouse.x * 0.9, 0.55 * Math.cos(at * 1.4 + clock * 0.05) + mouse.y * 0.6];
        const deep = 37 * 37 * 0.004 / 40;
        const eye = [bend[0] * deep * L.focal * L.H / L.W, bend[1] * deep * L.focal];
        const light = STOPS[i].light.map((c, k) => mix(c, (STOPS[i + 1] ?? STOPS[i]).light[k], ease));
        const dot = L.unit * L.far * (canvas.width / L.W);    // pixels par unité, à une unité de l'oeil

        const start = ({ p, u }, vao) => {
            gl.useProgram(p);
            gl.bindVertexArray(vao);
            gl.uniformMatrix4fv(u.uPV, false, PV);
            gl.uniform1f(u.uFade, fade);
            return u;
        };
        const bind = (map) => gl.bindTexture(gl.TEXTURE_2D, map);

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(11 / 255, 11 / 255, 11 / 255, 1);     // le fond du site
        gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        // Lueur au fond
        let u = start(glow, quad.vao);
        gl.depthMask(false);
        gl.uniform3fv(u.uLight, GREEN);
        gl.uniform2fv(u.uEye, eye);
        gl.uniform1f(u.uAspect, aspect);
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        // Captures, de la plus lointaine à la plus proche
        const flying = [];
        u = start(screen, quad.vao);
        gl.uniform1i(u.uMap, 0);
        gl.uniform2fv(u.uGrid, GRID);
        for (let k = Math.min(i + FAR, N - 1); k >= Math.max(i, 0); k--) {
            const it = items[k], s = world[k].screen, d = at - k;
            if (!s) continue;
            it.on += ((it.map ? 1 : 0) - it.on) * Math.min(dt * 3, 1);
            const phase = clamp((d - 0.01) / 0.33), locked = d === 0 && still && it.img;
            it.clear = locked ? Math.min(it.clear + dt * 5, 1) : 0;
            put(screens[k], "visibility", locked ? "visible" : "hidden");
            put(screens[k], "opacity", smooth(0, 1, it.clear).toFixed(2));
            if (!it.map || phase >= 1) continue;
            const M = pose(flight(world[k], d, L, bend));
            // Celles qui attendent leur tour restent dans l'ombre, et disparaissent pendant la lecture
            const wake1 = smooth(-1.15, -0.25, d), seen = it.on * (d < -0.5 ? mix(1, 1 - calm * calm, smooth(-0.5, -0.9, d)) : 1) * (1 - smooth(-2, -2.9, d));
            flying.push({ k, M, phase });
            if (seen < 0.01) continue;
            bind(it.map);
            gl.uniformMatrix4fv(u.uM, false, M);
            gl.uniform2f(u.uHalf, s.hw, s.hh);
            gl.uniform3fv(u.uLight, STOPS[k].light);
            gl.uniform1f(u.uPhase, phase);
            gl.uniform1f(u.uFade, fade * seen);
            gl.uniform1f(u.uDim, mix(0.5, 1, wake1));
            gl.uniform1f(u.uHalo, 1);
            gl.uniform1f(u.uLayers, 1);
            gl.depthMask(false);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
            gl.depthMask(fade * seen > 0.5);     // presque effacée, elle ne doit plus cacher les particules
            gl.uniform1f(u.uHalo, 0);
            gl.uniform1f(u.uLayers, 6);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 6);
        }

        gl.depthMask(true);

        // Chiffres en relief : ils arrivent du fond, puis passent derrière nous
        u = start(text, quad.vao);
        gl.uniform1i(u.uMap, 0);
        gl.uniform1f(u.uLayers, LAYERS);
        for (let k = Math.min(i + 1, N - 1); k >= i; k--) {
            const d = at - k + (k === N - 1 ? smooth(0, 1, ending) * 0.6 : 0), n = world[k].number, power = (d < 0 ? smooth(-0.5, -0.12, d) : 1 - smooth(0.1, 0.3, d)) * fade;
            if (power < 0.01) continue;
            bind(items[k].text);
            gl.uniform3f(u.uAt, n.x, n.y, -L.far + (d < 0 ? GAP * 0.6 * d : GAP * 0.32 * d) - now.before * 2);
            gl.uniform2f(u.uHalf, n.hw, n.hh);
            gl.uniform1f(u.uDepth, n.deep * (1 + 5 * smooth(0, 0.45, Math.abs(d))));
            gl.uniform3fv(u.uLight, STOPS[k].light);
            gl.uniform1f(u.uPower, power);
            gl.depthMask(power > 0.5);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, LAYERS);
        }

        // Les outils utilisés pour cette application tournent dans l'air, à côté d'elle
        u = start(solid, null);
        gl.uniform1i(u.uMap, 0);
        const both = (count) => {
            for (const side of [-1, 1]) {
                gl.uniform1f(solid.u.uBack, side);
                gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
            }
        };
        for (const k of [i, i + 1]) {
            if (!world[k]) continue;
            const d = at - k + (k === N - 1 ? smooth(0, 1, ending) * 0.6 : 0), list = STOPS[k].icons, { ring } = world[k];
            const power = (d < 0 ? smooth(-0.62, -0.2, d) : 1 - smooth(0.12, 0.34, d)) * fade;
            if (power < 0.01) continue;
            pieces.place(u, { L, spots: world[k].charts, first: k, d, clock, light: STOPS[k].light, power, back: now.before * 2 });
            gl.uniform3fv(u.uLight, STOPS[k].light);
            list.forEach((cls, n) => {
                const it = icons.get(cls);
                if (!it?.solid) return;
                it.on = Math.min(it.on + dt, 1);
                const spot = orbit(ring, clock * 0.2 + (n / list.length) * Math.PI * 2, d, L, bend);
                // Elle s'efface en longeant le bord du texte, et revient en dessous (au-dessus aussi autour d'un titre)
                const side = (STOPS[k].page && !L.tall ? ring.y - spot.y : Math.abs(spot.y - ring.y)) / ring.b;
                const clear = STOPS[k].page || L.tall ? mix(1, smooth(0.62, 0.92, side), 1 - smooth(0, 0.3, Math.abs(d))) : 1;
                if (power * clear < 0.01) return;
                const size = (spot.size / Math.max(it.ratio, 1)) * smooth(0, 1, it.on);
                gl.bindVertexArray(it.solid.vao);
                bind(it.shape);
                gl.uniformMatrix4fv(u.uM, false, pose({ ...spot, z: spot.z - now.before * 2, yaw: clock * 0.9 + n * 1.7 + d * 5, pitch: 0.3 * Math.sin(clock * 0.7 + n * 2.1), roll: 0.18 * Math.sin(clock * 0.5 + n), size }));
                gl.uniform1f(u.uPower, power * clear);
                gl.depthMask(power * clear > 0.5);
                both(it.solid.count);
            });
        }

        // Des morceaux d'interface en volume flottent autour, emportés plus lentement que les particules
        pieces.drift(u, {
            L, spin, bend, clock, light, power: fade, calm: calm * calm, zones: [here.quiet, here.still],
            travel: at * GAP * 0.8 + ending * GAP + clock * 0.3 - now.before * 5,
        });

        // Le tourbillon, ses traits de lumière et les signes qu'il emporte
        gl.depthMask(false);
        const tunnel = (prog, vao) => {
            const v = start(prog, vao);
            gl.uniform2f(v.uRes, canvas.width, canvas.height);
            gl.uniform2fv(v.uBend, bend);
            gl.uniform4fv(v.uQuiet, here.quiet);
            gl.uniform4fv(v.uStill, here.still);
            gl.uniform1f(v.uTravel, at * GAP + ending * GAP + clock * 0.35 - now.before * 5);
            gl.uniform1f(v.uSpin, spin);
            gl.uniform1f(v.uRush, clamp(rush * 0.55, -1.2, 1.2));
            gl.uniform1f(v.uCalm, calm * calm);
            gl.uniform1f(v.uPx, dot * 0.0125);
            gl.uniform1f(v.uFar, L.far);
            gl.uniform1f(v.uTime, clock);
            gl.uniform3fv(v.uLight, GREEN);
            return v;
        };
        u = tunnel(ribbon, empty);
        gl.uniform1f(u.uSteps, STEPS);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2, RIBBONS);
        u = tunnel(sign, dust.vao);
        bind(figures);
        gl.uniform1i(u.uMap, 0);
        gl.uniform1f(u.uCount, SIGNS.length);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, FIGURES);
        u = tunnel(swirl, dust.vao);
        gl.uniform3fv(u.uTint, light);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, GRAINS);

        // Les morceaux de la capture qui s'en va
        u = start(pixel, empty);
        gl.uniform1i(u.uMap, 0);
        gl.uniform2fv(u.uGrid, GRID);
        for (const { k, M, phase } of flying) {
            if (phase <= 0) continue;
            gl.uniform1f(u.uPx, (dot * world[k].screen.hw * 2) / GRID[0]);
            bind(items[k].map);
            gl.uniformMatrix4fv(u.uM, false, M);
            gl.uniform2f(u.uHalf, world[k].screen.hw, world[k].screen.hh);
            gl.uniform3fv(u.uLight, STOPS[k].light);
            gl.uniform1f(u.uPhase, phase);
            gl.drawArrays(gl.POINTS, 0, GRID[0] * GRID[1]);
        }
        gl.depthMask(true);

        // Textes : de vrais paragraphes, posés au pixel près pendant l'arrêt
        captions.forEach((el, k) => {
            const d = at - k + (k === N - 1 ? ending * 0.6 : 0), c = world[k].caption;
            const show = Math.abs(d) >= 1 ? 0 : (d < 0 ? smooth(-0.3, -0.04, d) : 1 - smooth(0.02, 0.18, d)) * fade;
            put(el, "visibility", show > 0.01 ? "visible" : "hidden");
            if (show <= 0.01) return;
            const z = d === 0 ? 1 : L.far / (L.far - (d < 0 ? 5 : 2.6) * d), mx = L.W / 2, my = L.H / 2;
            put(el, "opacity", show.toFixed(3));
            put(el, "transform", `translate(${(mx + (c.x - mx) * z).toFixed(2)}px, ${(my + (c.y - my) * z).toFixed(2)}px) scale(${z.toFixed(4)})`);
        });
        for (let k = 0; k < N; k++) if (screens[k] && (k < i || k > i + FAR)) put(screens[k], "visibility", "hidden");
        if (main !== current) onStop(current = main);
    }

    const middle = (i) => TRACK.parts[i].at + TRACK.parts[i].hold / 2;

    // Où aller : la position du défilement, plus l'avance prise pour finir un trajet.
    // Un petit geste suffit pour amener l'écran suivant. Quand le geste est fini, la page se recale en silence
    // sur ce qu'on voit (la scène est fixe, rien ne bouge) : le geste suivant repart toujours du même endroit.
    function target(dt) {
        const real = (scroll - origin) / L.H, step = real - rest.real, end = TRACK.length;
        rest.real = real;
        if (Math.abs(step) > 0.0004) {
            rest.idle = 0;
            rest.way = Math.sign(step);
        } else rest.idle += dt;
        // Au pavé tactile et au doigt, le geste finit par un long ralenti : on n'attend pas l'arrêt complet pour amener la suite
        rest.speed += (Math.abs(step) / dt - rest.speed) * Math.min(dt * 14, 1);
        rest.slow = rest.speed < 0.7;
        if (rest.goal !== null && (Math.abs(real - rest.goal) < 0.01 || rest.idle > 0.6)) rest.goal = null;

        // Arrivé sur un arrêt, la fin du ralenti ne fait plus rien bouger. Un vrai nouveau mouvement libère l'image.
        if (rest.lock >= 0 && (rest.speed > 1 || Math.abs(real - rest.from) > 0.3 || real <= 0 || real >= end)) rest.lock = -1;
        if (rest.lock < 0) {
            rest.ahead = Math.sign(rest.ahead) * Math.max(Math.abs(rest.ahead) - Math.abs(step) * 0.3, 0);
            const { i, t } = locate(real + rest.ahead), done = rest.way > 0 ? t : 1 - t;
            if (rest.slow && rest.goal === null && real > 0 && t > 0 && TRACK.parts[i + 1]) {
                // Le premier trajet d'un geste part tout de suite ; les suivants seulement s'ils sont à moitié faits
                const go = done > (rest.trips ? 0.5 : 0.04);
                if (go || rest.idle > 0.1 || rest.trips) {
                    rest.lock = go === rest.way > 0 ? i + 1 : i;
                    rest.from = real;
                    if (go) rest.trips++;
                }
            }
            if (t === 0 && i !== rest.stop) {
                if (rest.idle < 0.1) rest.trips++;
                rest.stop = i;
            }
        }
        if (rest.lock >= 0) {
            rest.ahead = clamp(middle(rest.lock) - real, -0.8, 0.8);
            rest.stop = rest.lock;
        }
        const to = real + rest.ahead * clamp(real / 0.1) * clamp((end - real) / 0.5);

        if (rest.idle > 0.12) {
            rest.trips = 0;
            if (rest.lock >= 0 && !rest.touch) {
                window.scrollTo({ top: origin + to * L.H, behavior: "instant" });
                scroll = window.scrollY;
                rest.real = (scroll - origin) / L.H;
                rest.ahead = to - rest.real;
                rest.lock = -1;
            }
        }
        return to;
    }

    // Suivi amorti : la vitesse aussi est continue, chaque cran de molette se fond dans le précédent
    function follow(to, time, dt) {
        const w = 2 / time, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), gap = now.u - to, pull = (now.v + w * gap) * dt;
        now.v = (now.v - w * pull) * e;
        now.u = to + (gap + pull) * e;
    }

    function frame(ms) {
        raf = 0;
        if (dead || !visible || gl.isContextLost()) return;
        const gap = ms - last, dt = clamp(gap / 1000, 0.001, 0.05);
        last = ms;
        clock += dt;
        const u = target(dt), before = clamp(-u);
        if (!now || Math.abs(u - now.u) > 6) now = { u, before, v: 0, time: 0.14 };
        now.time += ((rest.slow ? 0.2 : 0.13) - now.time) * Math.min(dt * 8, 1);
        follow(u, now.time, dt);
        now.before += (before - now.before) * (1 - Math.exp(-dt * 9));
        const m = 1 - Math.exp(-dt * 4);
        mouse.x += (mouse.tx - mouse.x) * m;
        mouse.y += (mouse.ty - mouse.y) * m;

        // Tout ce qui peut accrocher attend qu'on soit arrêté devant un écran. En route, seule la suite immédiate compte.
        const { i, t } = locate(now.u), calm = t === 0 && rest.idle > 0.3;
        if (calm || !items[i].map || !items[Math.min(i + 1, N - 1)].map) fetchNext(i, calm ? N : i + 2);

        // Machine lente : on baisse la finesse du décor, jamais celle des captures ni des textes
        if (gap < 120 && ms > pace.skip) { pace.slow += gap > 18.5; pace.n++; }
        if (pace.n >= 60 && (calm || pace.n > 240)) {
            const slow = pace.slow / pace.n;
            pace.slow = pace.n = 0;
            if (slow > 0.2 && scale > 0.65) {
                scale -= 0.12;
                pace.next = ms + pace.wait;
                pace.wait *= 2;
                resize();
            } else if (slow < 0.04 && scale < 1 && ms > pace.next) {
                scale = Math.min(scale + 0.12, 1);
                resize();
            }
        }
        draw(dt);
        raf = requestAnimationFrame(frame);
    }
    function wake() {
        if (raf || dead || !visible) return;
        last = performance.now();
        raf = requestAnimationFrame(frame);
    }

    const onMove = (e) => {
        if (e.pointerType !== "mouse") return;
        mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.ty = 1 - (e.clientY / window.innerHeight) * 2;
    };
    const refit = async () => {
        if (!lettered && await hasFont() && !dead) {
            lettered = true;
            items.forEach((it, i) => {
                gl.deleteTexture(it.text);
                Object.assign(it, write(STOPS[i].number));
            });
        }
        if (!dead) resize(true);
    };
    // La page peut changer de hauteur au-dessus de la visite : sa place est relue à chaque défilement
    const onScroll = () => {
        scroll = window.scrollY;
        origin = section.getBoundingClientRect().top + scroll;
    };
    const watch = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        wake();
    });
    const sizes = new ResizeObserver(() => { resize(); if (now && visible) draw(0.001); wake(); });
    resize();
    canvas.style.visibility = "visible";
    watch.observe(section);
    sizes.observe(stage);
    sizes.observe(document.body);
    const onTouch = (e) => { rest.touch = e.touches.length > 0; };
    const touches = ["touchstart", "touchend", "touchcancel"];
    window.addEventListener("scroll", onScroll, { passive: true });
    for (const t of touches) window.addEventListener(t, onTouch, { passive: true });
    document.fonts.addEventListener("loadingdone", refit);
    window.addEventListener("pointermove", onMove, { passive: true });

    // Avant qu'on arrive : les premières captures, puis quelques images dessinées hors de l'écran.
    // La carte graphique a tout préparé quand la visite commence.
    (async () => {
        const [a, b] = TRACK.parts, stops = [a.at + a.hold + a.move * 0.36, middle(1), b.at + b.hold + b.move * 0.2, b.at + b.hold + b.move * 0.62];
        const all = !phone && !navigator.connection?.saveData;
        for (let n = 0; n < 240 && !visible && !dead; n++) {
            fetchNext(1, all && n > 30 ? N : 4);
            await wait(100);
            if (visible || dead || !stops.length || ![...icons.values()].some((it) => it.solid) || !items[2].map || !items[1].img) continue;
            now = { u: stops.shift(), before: 0, v: 0, time: 0.2 };
            draw(0.016);
            now = null;
            current = -1;
        }
    })();

    return {
        // Où défiler pour se trouver au milieu de l'arrêt i
        scrollFor(i) {
            rest.ahead = 0;
            rest.lock = -1;
            rest.goal = middle(i);
            return origin + rest.goal * L.H;
        },
        destroy() {
            dead = true;
            cancelAnimationFrame(raf);
            watch.disconnect();
            sizes.disconnect();
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("scroll", onScroll);
            for (const t of touches) window.removeEventListener(t, onTouch);
            document.fonts.removeEventListener("loadingdone", refit);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
        },
    };
}
