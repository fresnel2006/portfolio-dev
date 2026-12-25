// Ce qui s'imprime dans la scène : les lignes de code et les fonctions sur les plaques, l'application sur l'écran de l'appareil.
import { ICONS } from "../icons.js";

export const HIGH = 0.4;                                      // hauteur d'une plaque
const CELL = 112, WIDE = 1280, PAD = 34, GUTTER = 74;         // en points, sur la feuille où les textes sont dessinés
export const LONG = (HIGH * WIDE) / CELL / 2;                 // la plus grande demi-largeur possible
const MONO = "\"Cascadia Mono\", Consolas, \"SF Mono\", Menlo, monospace", SANS = "Poppins, sans-serif";
const KEEP = 4;                                               // écrans gardés en mémoire

// Les couleurs d'un éditeur : textes, mots du langage, nombres, fonctions, ponctuation
const WORDS = new Set("await async new if return late void select from and Future Stream List String bool number".split(" "));
const colorOf = (bit, after) => {
    if (/^"/.test(bit)) return "#7ee2b8";
    if (WORDS.has(bit)) return "#8db4ff";
    if (/^\d/.test(bit)) return "#c4b5fd";
    if (/^@/.test(bit) || (/^[\w$]/.test(bit) && after === "(")) return "#ffffff";
    return /^[\w$]/.test(bit) ? "#cfdcf0" : "#8497b3";
};

export function createPages(gl, { texture, sharpen }) {
    const sheets = new Map(), shots = new Map();
    let dead = false;

    const icon = (ctx, name, x, y, size, color) => {
        const [w, h, d] = ICONS[name], k = size / Math.max(w, h);
        ctx.save();
        ctx.translate(x - (w * k) / 2, y - (h * k) / 2);
        ctx.scale(k, k);
        ctx.fillStyle = color;
        ctx.fill(new Path2D(d));
        ctx.restore();
    };

    // ── Les plaques d'un projet : chaque ligne de code, et la fonction qu'elle devient ──
    function sheet({ title, code }) {
        if (sheets.has(title)) return sheets.get(title);
        const board = document.createElement("canvas"), ctx = board.getContext("2d");
        const write = (value, x, y, font, color) => { ctx.font = font; ctx.fillStyle = color; ctx.fillText(value, x, y); return ctx.measureText(value).width; };
        ctx.font = `600 42px ${MONO}`;
        const longest = Math.max(...code.map(([line]) => ctx.measureText(line).width)), mono = `600 ${42 * Math.min(1, (WIDE - GUTTER - PAD) / longest)}px ${MONO}`;
        board.width = WIDE;
        board.height = CELL * 2 * code.length;
        ctx.textBaseline = "middle";
        const rows = code.map(([line, what, mark], i) => {
            const top = CELL * i * 2;
            write(String(i + 1), PAD * 0.75, top + CELL * 0.53, mono, "#51627d");
            let x = GUTTER;
            const bits = line.match(/"[^"]*"?|@?[\w$]+|\s+|[^\w\s]/g);
            bits.forEach((bit, k) => { x += write(bit, x, top + CELL * 0.53, mono, colorOf(bit, bits[k + 1])); });
            icon(ctx, mark, PAD + 24, top + CELL * 1.5, 48, "#8af0c8");
            return [x + PAD, PAD + 74 + write(what, PAD + 74, top + CELL * 1.545, `600 48px ${SANS}`, "#ffffff") + PAD * 1.2];
        });
        // Les fonctions d'un projet ont toutes la même largeur : posées sur l'écran, elles forment une page
        const same = Math.max(...rows.map(([, w]) => w)), part = (w, row) => ({ half: (HIGH * w) / CELL / 2, area: [0, (CELL * row + 0.5) / board.height, w / WIDE, (CELL * (row + 1) - 0.5) / board.height] });
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        const map = texture(board);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        const made = { map, first: (HIGH * GUTTER) / CELL / 2, lines: rows.map(([w], i) => ({ raw: part(w, i * 2), made: part(same, i * 2 + 1) })) };
        sheets.set(title, made);
        return made;
    }

    // ── L'écran d'un projet : sa capture telle quelle, ou son logo sur son fond, sous une barre d'adresse si c'est un site ──
    async function paint(it, screen, bar) {
        const { w, h } = it, high = h - bar;
        const image = screen.src && await fetch(screen.src).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((blob) => createImageBitmap(blob));
        if (!screen.src || bar) await document.fonts.load("500 30px Poppins").catch(() => {});
        if (dead || it.gone) return;
        const board = document.createElement("canvas"), ctx = board.getContext("2d");
        const put = (source, y) => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, source);
        const map = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, map);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
        if (bar) {
            board.width = w;
            board.height = bar;
            ctx.fillStyle = "#141a18";
            ctx.fillRect(0, 0, w, bar);
            ["#10b981", "#33423d", "#33423d"].forEach((color, i) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(bar * (0.62 + i * 0.5), bar / 2, bar * 0.14, 0, 7); ctx.fill(); });
            ctx.fillStyle = "#0b100e";
            ctx.beginPath();
            ctx.roundRect(w * 0.24, bar * 0.18, w * 0.52, bar * 0.64, bar * 0.32);
            ctx.fill();
            Object.assign(ctx, { font: `500 ${bar * 0.4}px ${SANS}`, fillStyle: "#d5dfdb", textAlign: "center", textBaseline: "middle" });
            ctx.fillText(screen.bar, w / 2, bar * 0.53);
            put(board, 0);
        }
        if (screen.ground) {
            board.width = w;
            board.height = high;
            ctx.fillStyle = screen.ground;
            ctx.fillRect(0, 0, w, high);
            if (image) {
                const wide = w * screen.logo, tall = (wide * image.height) / image.width;
                ctx.imageSmoothingQuality = "high";
                ctx.drawImage(image, (w - wide) / 2, (high - tall) / 2, wide, tall);
            } else {
                icon(ctx, screen.icon, w / 2, high * 0.42, w * 0.13, "#8af0c8");
                Object.assign(ctx, { font: `600 ${w * 0.05}px ${SANS}`, fillStyle: "#ffffff", textAlign: "center", textBaseline: "middle" });
                ctx.fillText(screen.name, w / 2, high * 0.63);
            }
            put(board, bar);
        } else put(image, bar);
        image?.close();
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
        sharpen(gl.TEXTURE_2D);
        it.map = map;
    }

    function shot({ title, screen }) {
        const known = shots.get(title);
        if (known) { shots.delete(title); shots.set(title, known); return known; }
        const [w, tall] = screen.size, bar = screen.bar ? Math.round(w * 0.058) : 0, it = { w, h: tall + bar, ratio: w / (tall + bar), phone: w < tall, map: null };
        shots.set(title, it);
        paint(it, screen, bar).catch((error) => { it.broken = true; console.warn("Écran indisponible :", title, error.message); });
        for (const [name, old] of shots) {
            if (shots.size <= KEEP) break;
            shots.delete(name);
            old.gone = true;
            if (old.map) gl.deleteTexture(old.map);
        }
        return it;
    }

    return {
        sheet, shot,
        // La police est arrivée après les textes : ils seront redessinés
        forget() {
            const old = [...sheets.values()];
            sheets.clear();
            return () => old.forEach(({ map }) => gl.deleteTexture(map));
        },
        destroy() { dead = true; },
    };
}
