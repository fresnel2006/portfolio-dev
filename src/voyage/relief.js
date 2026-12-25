// Donne du volume à une icône, et de l'épaisseur à un texte.
import { ICONS } from "../icons.js";

// Tout se fait dans un fil séparé (inflate.worker.js) : le défilement n'attend jamais.
// L'image est confiée au calcul : elle n'est plus utilisable après.
let worker = null, count = 0;
// size : finesse du volume, à réduire pour un objet dessiné petit
export function inflate(image, size = 92) {
    worker ??= new Worker(new URL("./inflate.worker.js", import.meta.url), { type: "module" });
    const id = ++count;
    return new Promise((resolve, reject) => {
        const done = ({ data }) => {
            if (data.id !== id) return;
            worker.removeEventListener("message", done);
            if (data.error) reject(new Error(data.error));
            else resolve(data);
        };
        worker.addEventListener("message", done);
        worker.addEventListener("error", reject, { once: true });
        worker.postMessage({ id, image, size }, [image]);
    });
}

// Une icône du site, dessinée en blanc et recadrée au plus près
export function glyph(name) {
    const [, , d] = ICONS[name], ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    svg.style.cssText = "position:absolute;visibility:hidden";
    svg.append(path);
    document.body.append(svg);
    const box = path.getBBox(), k = 220 / Math.max(box.width, box.height), pad = 10;
    svg.remove();
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    canvas.width = Math.ceil(box.width * k) + pad * 2;
    canvas.height = Math.ceil(box.height * k) + pad * 2;
    ctx.setTransform(k, 0, 0, k, pad - box.x * k, pad - box.y * k);
    ctx.fillStyle = "#fff";
    ctx.fill(new Path2D(d));
    return createImageBitmap(canvas, { premultiplyAlpha: "premultiply" });
}

// La donnée brute qui vole dans le tourbillon : une bande de signes
export function signs(text) {
    const cell = 64, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    canvas.width = cell * text.length;
    canvas.height = cell;
    Object.assign(ctx, { font: "600 50px Poppins, sans-serif", fillStyle: "#fff", textAlign: "center", textBaseline: "middle" });
    [...text].forEach((c, i) => ctx.fillText(c, cell * (i + 0.5), cell * 0.54));
    return canvas;
}

// Texte pour les lettres en relief. Rouge : le contour net. Vert : le même, flou, qui donne l'orientation des tranches.
// Tout reste sur la carte graphique : relire les pixels bloquerait la page.
export function letters(text) {
    const size = 210, pad = 26, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    const setup = () => { ctx.font = `800 ${size}px Poppins, sans-serif`; ctx.letterSpacing = "-6px"; ctx.textBaseline = "alphabetic"; };
    setup();
    const cap = ctx.measureText("0").actualBoundingBoxAscent, wide = Math.ceil(ctx.measureText(text).width);
    canvas.width = wide + pad * 2;
    canvas.height = Math.ceil(cap + pad * 2 + size * 0.16);
    setup();
    const { width, height } = canvas, write = (color) => { ctx.fillStyle = color; ctx.fillText(text, pad, pad + cap); };
    write("#0f0");
    const small = document.createElement("canvas"), s = small.getContext("2d"), k = 9;
    small.width = Math.ceil(width / k);
    small.height = Math.ceil(height / k);
    s.imageSmoothingQuality = "high";
    s.drawImage(canvas, 0, 0, small.width, small.height);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(small, 0, 0, width, height);
    write("#f00");
    return { canvas, width, height, cap, pad, wide };
}
