// L'image est « gonflée » : on résout Δh = -1 à l'intérieur du contour, puis on prend la racine.
// Un disque donne une sphère, une feuille donne un coussin. Résultat : une vraie surface fermée.
self.onmessage = ({ data: { id, image, size: big } }) => {
    const ratio = image.height / image.width, thick = 0.26;
    const W = ratio > 1 ? Math.round(big / ratio) : big, H = ratio > 1 ? big : Math.max(Math.round(big * ratio), 8);
    let px;
    try {
        const ctx = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true });
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, 0, 0, W, H);
        image.close();
        px = ctx.getImageData(0, 0, W, H).data;
    } catch (error) {
        self.postMessage({ id, error: error.message });
        return;
    }
    const phi = new Float32Array(W * H), inside = new Uint8Array(W * H);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) inside[y * W + x] = px[(y * W + x) * 4 + 3] > 110 ? 1 : 0;
    const omega = 2 / (1 + Math.sin(Math.PI / Math.max(W, H)));
    for (let n = 0; n < 320; n++) for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
        if (inside[i]) phi[i] += omega * ((phi[i - 1] + phi[i + 1] + phi[i - W] + phi[i + W] + 1) / 4 - phi[i]);
    }
    // Le bord suit la grille en escalier : on l'adoucit pour que la tranche soit lisse
    for (let n = 0; n < 3; n++) {
        const old = phi.slice();
        for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
            const cross = old[i - 1] + old[i + 1] + old[i - W] + old[i + W];
            const corner = old[i - W - 1] + old[i - W + 1] + old[i + W - 1] + old[i + W + 1];
            phi[i] = (old[i] * 4 + cross * 2 + corner) / 16;
        }
    }
    const height = phi.map((v) => {
        const h = (2 * Math.sqrt(Math.max(v - 0.9, 0))) / W;
        return (thick / 2) * Math.min(1, h / 0.035) ** 0.6;
    });

    const verts = new Float32Array(W * H * 8), index = new Uint16Array((W - 1) * (H - 1) * 6);
    const at = (x, y) => height[Math.min(Math.max(y, 0), H - 1) * W + Math.min(Math.max(x, 0), W - 1)];
    let k = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const gx = (at(x + 1, y) - at(x - 1, y)) * (W / 2), gy = (at(x, y + 1) - at(x, y - 1)) * (W / 2);
        const l = Math.hypot(gx, gy, 1), u = (x + 0.5) / W, v = (y + 0.5) / H, a = y * W + x;
        verts.set([u - 0.5, (0.5 - v) * ratio, at(x, y), -gx / l, gy / l, 1 / l, u, v], a * 8);
        // Rien à dessiner là où l'image est vide
        if (x === W - 1 || y === H - 1 || !(px[a * 4 + 3] | px[a * 4 + 7] | px[(a + W) * 4 + 3] | px[(a + W) * 4 + 7])) continue;
        index.set([a, a + W, a + 1, a + 1, a + W, a + W + 1], k);
        k += 6;
    }
    const used = index.slice(0, k);
    self.postMessage({ id, verts, index: used, ratio }, [verts.buffer, used.buffer]);
};
