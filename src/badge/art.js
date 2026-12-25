// Visuels imprimés du badge (textes du recto, verso, cordon), dessinés une seule fois sur des canvas.
import { F } from "../logos.js";

const ART_W = 800;
const ART_H = 1066;
const FONT = "Poppins, sans-serif";
const GREEN = "#10b981";
const FOIL = "#ff00ff";     // le magenta marque ce que la carte graphique remplace par le film holographique

const canvasOf = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d")];
};

export const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
});

const text = (ctx, value, x, y, size, weight, color, spacing = 0) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
};

// Le F du logo. Renvoie son coin bas gauche et sa hauteur, en fractions de la carte : les anneaux du film partent de là.
const stamp = (ctx, x, y, height) => {
    const k = height / 708;
    ctx.save();
    ctx.translate(x - 50 * k, y - height);
    ctx.scale(k, k);
    ctx.fillStyle = FOIL;
    ctx.fill(new Path2D(F));
    ctx.restore();
    return [x / ART_W, y / ART_H, height / ART_H];
};

export function drawFront() {
    const [c, ctx] = canvasOf(ART_W, ART_H);
    text(ctx, "Ange Fresnel", 50, ART_H - 192, 50, 600, "#fff", -1);
    text(ctx, "TRAORÉ", 46, ART_H - 96, 96, 800, "#fff", -3);
    text(ctx, "Développeur Fullstack", 50, ART_H - 44, 32, 500, "#5eead4");
    return { image: c, foil: stamp(ctx, ART_W - 138, ART_H - 98, 126) };
}

export function drawBack() {
    const [c, ctx] = canvasOf(ART_W, ART_H);
    // Mot en contour, comme le bandeau du site
    ctx.save();
    ctx.translate(ART_W - 34, ART_H - 40);
    ctx.rotate(-Math.PI / 2);
    ctx.font = `800 330px ${FONT}`;
    ctx.letterSpacing = "-8px";
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "rgba(110, 231, 183, .2)";
    ctx.strokeText("DEV", 0, 0);
    ctx.restore();

    const foil = stamp(ctx, 58, 330, 190);
    text(ctx, "ANGE", 52, 458, 96, 800, "#fff", -2);
    text(ctx, "FRESNEL", 52, 548, 96, 800, "#fff", -2);
    text(ctx, "TRAORÉ", 52, 638, 96, 800, GREEN, -2);
    text(ctx, "Développeur Fullstack", 56, 722, 36, 500, "#e5e5e5");
    text(ctx, "Web, mobile et data", 56, 770, 36, 500, "#e5e5e5");
    ctx.fillStyle = "rgba(110, 231, 183, .3)";
    ctx.fillRect(56, 892, 300, 2);
    text(ctx, "github.com/fresnel2006", 56, 946, 32, 500, "#fff");
    text(ctx, "Abidjan, Côte d'Ivoire", 56, 994, 30, 400, "#b5b5b5");
    return { image: c, foil };
}

// Motif du cordon, répété sur la longueur (dimensions en puissances de 2)
export function drawStrap() {
    const [c, ctx] = canvasOf(128, 1024);
    ctx.fillStyle = "#1b211f";
    ctx.fillRect(0, 0, 128, 1024);
    ctx.fillStyle = GREEN;
    ctx.fillRect(7, 0, 5, 1024);
    ctx.fillRect(116, 0, 5, 1024);
    // Les coutures
    ctx.fillStyle = "#3d4a45";
    for (let y = 2; y < 1024; y += 16) for (const x of [17, 109]) ctx.fillRect(x, y, 2, 9);
    ctx.translate(64, 0);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    text(ctx, "FRESNEL", -300, 5, 76, 700, "#f4f6f5", 2);
    text(ctx, "DEV", -760, 5, 76, 700, "#f4f6f5", 2);
    // Balise de code entre les mots
    for (const at of [-560, -960]) text(ctx, "</>", at, 5, 52, 700, GREEN);
    return c;
}
