// Les outils WebGL communs aux scènes 3D du site.

export const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

// L'image prend la taille de sa place dans la page. most : le nombre de points à ne pas dépasser. Rien si la place est vide.
export function fit(canvas, place, scale = 1, most = Infinity) {
    const W = place.clientWidth, H = place.clientHeight;
    if (!W || !H) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, W < 700 ? 2 : 1.5, Math.sqrt(most / (W * H))) * scale;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return { W, H, w, h, dpr };
}

// La finesse de l'image suit la machine : trop d'images lentes, la scène est dessinée plus petite ; quand tout va bien, elle remonte
export function createPace(resize, { least = 0.65, slow = 19 } = {}) {
    let count = 0, late = 0, from = 0, next = 0, patience = 5000;
    const pace = {
        scale: 1,
        // Ne compte pas les images des prochaines ms
        skip(ms, delay) { from = ms + delay; count = late = 0; },
        tick(ms, gap) {
            if (gap > 120 || ms < from) return;
            count++;
            late += gap > slow;
            if (count < 90) return;
            const part = late / count;
            count = late = 0;
            if (part > 0.3 && pace.scale > least) {
                pace.scale = Math.max(pace.scale * 0.85, least);
                next = ms + patience;
                patience *= 2;
            } else if (part < 0.05 && pace.scale < 1 && ms > next) pace.scale = Math.min(pace.scale / 0.85, 1);
            else return;
            pace.skip(ms, 600);
            resize();
        },
    };
    return pace;
}

// À créer avant de donner du travail à la carte graphique : une question posée pendant qu'elle travaille ferait attendre la page
export function createTools(gl) {
    const [vertex, parallel, aniso] = ["WEBGL_provoking_vertex", "KHR_parallel_shader_compile", "EXT_texture_filter_anisotropic"].map((name) => gl.getExtension(name));
    // Une valeur "flat" est lue par défaut sur le dernier point d'un triangle. Sous Windows cela impose une étape de plus
    // à la carte graphique, à chaque image. Ici les trois points portent toujours la même valeur : le premier convient.
    vertex?.provokingVertexWEBGL(0x8E4D);

    // names : les données de chaque point, dans l'ordre
    const program = (vert, frag, names = []) => {
        const p = gl.createProgram();
        const shaders = [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].map(([type, src]) => {
            const sh = gl.createShader(type);
            gl.shaderSource(sh, src);
            gl.compileShader(sh);
            gl.attachShader(p, sh);
            return sh;
        });
        names.forEach((name, i) => gl.bindAttribLocation(p, i, name));
        gl.linkProgram(p);
        return { p, shaders, u: {} };
    };

    // Attend que la carte graphique ait vraiment fini ce qu'on lui a donné, puis lui laisse un instant pour la page
    const idle = async (ms = 24) => {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        for (let n = 0; n < 80 && !gl.isContextLost() && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED; n++) await wait(8);
        gl.deleteSync(sync);
        await wait(ms);
    };

    // La carte graphique compile de son côté pendant que la page continue. Faux si la scène a été quittée entre-temps.
    // La première utilisation d'un programme la bloque un court instant : essayés un par un, avec une pause, cela ne se voit pas.
    const ready = async (programs, isDead, calmly = true) => {
        for (const { p, shaders, u } of programs) {
            while (parallel && !gl.isContextLost() && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) await wait(16);
            if (isDead()) return false;
            if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
                throw new Error(gl.getProgramInfoLog(p) + shaders.map((s) => gl.getShaderInfoLog(s)).join(""));
            }
            for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
                const { name } = gl.getActiveUniform(p, i);
                u[name] = gl.getUniformLocation(p, name);
            }
            if (!calmly) continue;
            gl.useProgram(p);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            await idle();
        }
        return !isDead();
    };

    // Range des nombres par paquets : layout donne la taille de chaque paquet
    const attributes = (data, layout, first = 0, divisor = 0, usage = gl.STATIC_DRAW) => {
        const buffer = gl.createBuffer(), stride = layout.reduce((a, b) => a + b) * 4;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), usage);
        let off = 0;
        layout.forEach((n, i) => {
            gl.enableVertexAttribArray(first + i);
            gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, off);
            gl.vertexAttribDivisor(first + i, divisor);
            off += n * 4;
        });
        return buffer;
    };

    const mesh = (verts, layout, index, usage) => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const buffer = attributes(verts, layout, 0, 0, usage);
        if (index) {
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index instanceof Uint16Array ? index : new Uint16Array(index), gl.STATIC_DRAW);
        }
        gl.bindVertexArray(null);
        return { vao, buffer, count: index ? index.length : verts.length / layout.reduce((a, b) => a + b) };
    };

    const sharpen = (target) => { if (aniso) gl.texParameterf(target, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
    const texture = (source) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        sharpen(gl.TEXTURE_2D);
        return t;
    };

    return { program, ready, idle, attributes, mesh, texture, sharpen };
}
