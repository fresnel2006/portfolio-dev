// La finition de l'image : ce qui brille déborde en halo, l'anneau envoie des rayons, une onde passe à chaque ligne de code.
// La scène est d'abord dessinée à part, dans des couleurs qui peuvent dépasser le blanc.
// soft : combien de fois les rayons sont dessinés plus petit que la scène. steps : combien de pas les suivent.
// Ce nombre est donné à la carte graphique image par image : écrit dans le programme, il allongeait beaucoup sa préparation.
// use : les programmes bright, down, up, rays et final, rangés là dès qu'ils sont lancés.

export function createFilm(gl, use, { soft = 8, steps = 18 } = {}) {
    // Le format le plus léger qui garde les fortes lumières. À défaut, des couleurs ordinaires.
    const formats = [
        gl.getExtension("EXT_color_buffer_float") && gl.R11F_G11F_B10F,
        gl.getExtension("EXT_color_buffer_half_float") && gl.RGBA16F,
        gl.RGBA8,
    ].filter(Boolean);
    const empty = gl.createVertexArray(), most = new Map();
    let format = formats[0], full = null, glow = [], beam = null, scene = null, sure = false;

    const picture = (w, h, deep) => {
        const tex = gl.createTexture(), fbo = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
        for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        const depth = deep && layer(gl.DEPTH_COMPONENT24, w, h, 0);
        if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        return { tex, fbo, depth, w, h };
    };
    const layer = (kind, w, h, samples) => {
        if (!most.has(kind)) most.set(kind, Math.min(gl.getInternalformatParameter(gl.RENDERBUFFER, kind, gl.SAMPLES)?.[0] ?? 0, 4));
        const buffer = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples ?? most.get(kind), kind, w, h);
        return buffer;
    };
    const clear = () => {
        for (const it of [full, beam, ...glow]) if (it) { gl.deleteTexture(it.tex); gl.deleteFramebuffer(it.fbo); if (it.depth) gl.deleteRenderbuffer(it.depth); }
        if (scene) { gl.deleteFramebuffer(scene.fbo); gl.deleteRenderbuffer(scene.color); gl.deleteRenderbuffer(scene.depth); }
        glow = [];
        full = beam = scene = null;
    };

    function size(w, h) {
        if (full?.w === w && full.h === h) return;
        for (;;) {
            clear();
            full = picture(w, h, true);
            scene = { fbo: gl.createFramebuffer(), color: layer(format, w, h), depth: layer(gl.DEPTH_COMPONENT24, w, h) };
            gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, scene.color);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, scene.depth);
            sure ||= gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
            if (sure || formats.length < 2 || gl.isContextLost()) break;
            formats.shift();
            [format] = formats;
        }
        for (let k = 4; glow.length < 5; k *= 2) glow.push(picture(Math.max(Math.ceil(w / k), 1), Math.max(Math.ceil(h / k), 1)));
        beam = picture(Math.max(Math.ceil(w / soft), 1), Math.max(Math.ceil(h / soft), 1));
    }

    const pass = ({ p, u }, to, w, h, from, set) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to);
        gl.viewport(0, 0, w, h);
        gl.useProgram(p);
        from.forEach(([name, { tex, w: tw, h: th }], i) => {
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.uniform1i(u[name], i);
            if (!i && u.uStep) gl.uniform2f(u.uStep, 1 / tw, 1 / th);
        });
        set?.(u);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    return {
        size,
        begin() {
            gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
            gl.viewport(0, 0, full.w, full.h);
        },
        // Les objets sont finis et lissés. Ce qui n'est que lumière a déjà des bords doux : on l'ajoute après, bien plus vite.
        // La profondeur n'est pas recopiée : cette opération coûterait à elle seule plus que toute la scène.
        // parts : les seules zones où il y a des objets (gauche, bas, largeur, hauteur). Le reste prend la couleur du fond, sans passer par le lissage.
        light(parts) {
            const { w, h } = full;
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene.fbo);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, full.fbo);
            if (parts) gl.clear(gl.COLOR_BUFFER_BIT);
            for (const [x, y, pw, ph] of parts ?? [[0, 0, w, h]]) gl.blitFramebuffer(x, y, x + pw, y + ph, x, y, x + pw, y + ph, gl.COLOR_BUFFER_BIT, gl.NEAREST);
            gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
            gl.bindFramebuffer(gl.FRAMEBUFFER, full.fbo);
        },
        // air : les rayons viennent d'une découpe de la scène (la signature), et non de ce qui brille
        end({ at = [0.5, 0.5], aspect = 1, shock = [0, 0], fade, air }) {
            const { w, h } = full;
            gl.disable(gl.DEPTH_TEST);
            gl.disable(gl.BLEND);
            gl.bindVertexArray(empty);
            const to = (it, prog, name, from, set) => pass(prog, it.fbo, it.w, it.h, [[name, from]], set);
            to(glow[0], use.bright, "uMap", full);
            for (let i = 1; i < glow.length; i++) to(glow[i], use.down, "uMap", glow[i - 1]);
            to(beam, use.rays, ...(air ? ["uMask", air.map] : ["uMap", glow[1]]), (u) => {
                if (air) air.set();
                else gl.uniform2fv(u.uAt, at);
                gl.uniform1i(u.uSteps, steps);
            });
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE);
            for (let i = glow.length - 1; i > 0; i--) to(glow[i - 1], use.up, "uMap", glow[i], (u) => gl.uniform1f(u.uPower, 0.8));
            gl.disable(gl.BLEND);
            pass(use.final, null, w, h, [["uScene", full], ["uGlow", glow[0]], ["uRays", beam]], (u) => {
                gl.uniform2fv(u.uAt, at);
                gl.uniform1f(u.uAspect, aspect);
                gl.uniform2fv(u.uShock, shock);
                gl.uniform1f(u.uFade, fade);
            });
        },
    };
}
