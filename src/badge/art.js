// Visuels imprimés du badge (recto, verso, cordon), dessinés une seule fois sur des canvas.
// Le recto reprend à l'identique le portrait pop art du site.

const ART_W = 800;
const ART_H = 1066;
const FONT = "Poppins, sans-serif";
const GREEN = "#10b981";

const canvasOf = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d", { willReadFrequently: true })];
};

export const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
});

// Même cadrage que la carte du site : object-fit cover, position 45% 40%, zoom 1.3
const drawPhoto = (ctx, img) => {
    const k = Math.max(ART_W / img.width, ART_H / img.height);
    const w = img.width * k, h = img.height * k;
    ctx.save();
    ctx.translate(ART_W * 0.42, ART_H * 0.46);
    ctx.scale(1.3, 1.3);
    ctx.translate(-ART_W * 0.42, -ART_H * 0.46);
    ctx.drawImage(img, (ART_W - w) * 0.45, (ART_H - h) * 0.4, w, h);
    ctx.restore();
};

// Aplats verts : niveaux de gris, 5 paliers, puis dégradé noir > vert > blanc
const popArt = (ctx) => {
    const levels = [0, 0.25, 0.5, 0.75, 1];
    const ramp = [[0.03, 0.04, 0.05], [0.08, 0.45, 0.35], [0.4, 0.85, 0.65], [0.9, 1, 0.95]];
    const lut = levels.map((v) => {
        const i = Math.min(2, Math.floor(v * 3)), f = v * 3 - i;
        return ramp[i].map((c, n) => ((c + (ramp[i + 1][n] - c) * f - 0.5) * 1.05 + 0.5) * 255);
    });
    const image = ctx.getImageData(0, 0, ART_W, ART_H), d = image.data;
    for (let i = 0; i < d.length; i += 4) {
        const y = (d[i] * 0.213 + d[i + 1] * 0.715 + d[i + 2] * 0.072) / 255;
        const c = lut[Math.min(4, Math.floor(y * 5))];
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
    }
    ctx.putImageData(image, 0, 0);
};

const halftone = (ctx) => {
    const [dot, g] = canvasOf(10, 10);
    const r = g.createRadialGradient(5, 5, 0, 5, 5, 3);
    r.addColorStop(0, "rgba(0,0,0,.4)");
    r.addColorStop(0.66, "rgba(0,0,0,.4)");
    r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 10, 10);
    ctx.fillStyle = ctx.createPattern(dot, "repeat");
    ctx.fillRect(0, 0, ART_W, ART_H);
};

const vignette = (ctx) => {
    ctx.save();
    ctx.translate(ART_W * 0.45, ART_H * 0.44);
    ctx.scale(ART_W * 0.58, ART_H * 0.5);
    const r = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    r.addColorStop(0.5, "rgba(11,11,11,0)");
    r.addColorStop(0.82, "rgba(11,11,11,.75)");
    r.addColorStop(1, "#0b0b0b");
    ctx.fillStyle = r;
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
    const l = ctx.createLinearGradient(0, 0, 0, ART_H);
    l.addColorStop(0.6, "rgba(11,11,11,0)");
    l.addColorStop(1, "rgba(11,11,11,.9)");
    ctx.fillStyle = l;
    ctx.fillRect(0, 0, ART_W, ART_H);
};

const text = (ctx, value, x, y, size, weight, color, spacing = 0) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
};

const nameplate = (ctx) => {
    text(ctx, "Ange Fresnel Traoré", 48, ART_H - 88, 38, 600, "#fff", -0.7);
    text(ctx, "Développeur Fullstack · Web et mobile", 48, ART_H - 48, 26, 500, GREEN);
};

export function drawFront(img) {
    const [pop, a] = canvasOf(ART_W, ART_H);
    drawPhoto(a, img);
    popArt(a);
    halftone(a);
    vignette(a);
    nameplate(a);
    const [real, b] = canvasOf(ART_W, ART_H);
    drawPhoto(b, img);
    vignette(b);
    nameplate(b);
    return { front: pop, real };
}

export function drawBack() {
    const [c, ctx] = canvasOf(ART_W, ART_H);
    ctx.fillStyle = "#0d1110";
    ctx.fillRect(0, 0, ART_W, ART_H);
    // Mot en contour, comme le bandeau du site
    ctx.save();
    ctx.translate(ART_W - 34, ART_H - 40);
    ctx.rotate(-Math.PI / 2);
    ctx.font = `800 330px ${FONT}`;
    ctx.letterSpacing = "-8px";
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#24302b";
    ctx.strokeText("DEV", 0, 0);
    ctx.restore();

    const g = ctx.createLinearGradient(56, 170, 156, 270);
    g.addColorStop(0, GREEN);
    g.addColorStop(1, "#059669");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(106, 222, 50, 0, 7);
    ctx.fill();
    ctx.textAlign = "center";
    text(ctx, "TA", 106, 238, 44, 700, "#fff");
    ctx.textAlign = "left";

    text(ctx, "ANGE", 52, 400, 92, 800, "#fff", -2);
    text(ctx, "FRESNEL", 52, 488, 92, 800, "#fff", -2);
    text(ctx, "TRAORÉ", 52, 576, 92, 800, GREEN, -2);
    text(ctx, "Développeur", 56, 660, 34, 500, "#d4d4d4");
    text(ctx, "Fullstack", 56, 706, 34, 500, "#d4d4d4");
    ctx.fillStyle = "#2a3531";
    ctx.fillRect(56, 884, 300, 2);
    text(ctx, "github.com/fresnel2006", 56, 938, 30, 500, "#fff");
    text(ctx, "Abidjan, Côte d'Ivoire", 56, 984, 28, 400, "#8a8a8a");
    return c;
}

// Motif du cordon, répété sur la longueur (dimensions en puissances de 2)
export function drawStrap() {
    const [c, ctx] = canvasOf(128, 1024);
    ctx.fillStyle = "#1b211f";
    ctx.fillRect(0, 0, 128, 1024);
    ctx.fillStyle = GREEN;
    ctx.fillRect(7, 0, 5, 1024);
    ctx.fillRect(116, 0, 5, 1024);
    ctx.translate(64, 0);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    text(ctx, "FRESNEL", -300, 5, 76, 700, "#f4f6f5", 2);
    text(ctx, "DEV", -760, 5, 76, 700, "#f4f6f5", 2);
    ctx.fillStyle = GREEN;
    // Balise de code entre les mots
    for (const at of [-560, -960]) text(ctx, "</>", at, 5, 52, 700, GREEN);
    return c;
}
