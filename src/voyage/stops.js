import { captures, projects } from "../projects.js";

// Les arrêts de la visite, dans l'ordre : un titre, neuf écrans de mes applications, puis le passage vers le code.
const GH = "https://github.com/fresnel2006";

// Les outils qui tournent autour des deux pages de titre
const TOOLS = ["react", "flutter", "firebase", "fastapi", "java", "spring", "python", "postgresql"];

const rgb = (r, g, b) => [r / 255, g / 255, b / 255];
const EMERALD = rgb(16, 185, 129), LEAF = rgb(34, 197, 94), RED = rgb(239, 68, 68), BLUE = rgb(59, 130, 246), WATER = rgb(56, 189, 248);

const [gvip, starpole, esatic, overflow] = projects;
const stack = ({ stack: list }, ...names) => list.filter(({ name }) => !names.length || names.includes(name));
const links = (project, label) => project.links.filter((link) => link.live || link.label === label).map((link) => (link.live ? link : { ...link, label: "Code source" }));

export const STOPS = [
    {
        id: "entree", name: "Début", number: "PROJETS", light: EMERALD, icons: TOOLS,
        title: "Mes projets en vrai", text: "Neuf écrans de mes applications, un par un. Défilez pour avancer, cliquez sur un écran pour le voir en grand.",
    },
    {
        id: "gvip", name: "GVIP", number: "GVIP", unit: gvip.kind, light: LEAF, page: captures.gvip,
        title: "Des colis entre Abidjan et la France, sans file d'attente", text: gvip.text, facts: gvip.counts,
        steps: stack(gvip), icons: ["react", "firebase", "fastapi", "vercel"], links: links(gvip),
    },
    {
        id: "risques", name: "Risques", number: "180", unit: "zones suivies", light: LEAF, page: captures.risques,
        title: "Le tableau des risques de GVIP",
        text: "Les communes et départements sous surveillance, triés par niveau d'impact. Une API FastAPI externe alimente ce tableau, pour anticiper les incidents.",
        steps: stack(gvip, "React + Vite", "FastAPI"), icons: ["react", "fastapi", "python"], links: links(gvip),
    },
    {
        id: "starpole", name: "StarPole", number: "STARPOLE", unit: "Site web en ligne", light: RED, page: captures.starpole,
        title: "L'aide de votre quartier, à portée de main", text: starpole.text, facts: starpole.counts,
        steps: stack(starpole), icons: ["flutter", "react", "firebase", "fastapi"], links: links(starpole, "Site web"),
    },
    {
        id: "accueil", name: "Accueil", number: "ACCUEIL", unit: "L'appli mobile StarPole", light: RED, page: captures.accueil,
        title: "Ce qui se passe autour de soi",
        text: "Dès l'ouverture\u00a0: les alertes à proximité, les types d'alerte et l'alerte en cours. Les voisins proches sont prévenus par notification push.",
        steps: stack(starpole, "Flutter", "Firebase"), icons: ["flutter", "firebase", "fastapi"], links: links(starpole, "Appli").slice(1),
    },
    {
        id: "carte", name: "Carte", number: "CARTE", unit: "L'appli mobile StarPole", light: RED, page: captures.alertes,
        title: "Toutes les alertes du quartier sur une carte",
        text: "Une carte Mapbox, le détail de chaque alerte et la publication d'une nouvelle. On peut demander un coup de main ou donner ce qui ne sert plus.",
        steps: stack(starpole, "Flutter", "Mapbox"), icons: ["flutter", "mapbox", "firebase"], links: links(starpole, "Appli").slice(1),
    },
    {
        id: "messages", name: "Messages", number: "MESSAGES", unit: "L'appli mobile StarPole", light: RED, page: captures.messages,
        title: "Discuter et s'appeler entre voisins",
        text: "Tout se passe dans l'appli\u00a0: la messagerie, les appels et le profil avec les aides apportées. Chaque aidant est noté pour rassurer la communauté.",
        steps: stack(starpole, "Flutter", "Firebase"), icons: ["flutter", "firebase", "fastapi"], links: links(starpole, "Appli").slice(1),
    },
    {
        id: "esatic", name: "ESATIC", number: "ESATIC", unit: esatic.kind, light: BLUE, page: captures.esatic,
        title: "Des examens sur ordinateur, corrigés automatiquement", text: esatic.text, facts: esatic.counts,
        steps: stack(esatic), icons: ["react", "vscode", "python", "vercel"], links: links(esatic),
    },
    {
        id: "overflow", name: "Overflow", number: "OVERFLOW", unit: "Appli mobile", light: WATER, page: captures.overflow,
        title: "Prévenir les inondations en Côte d'Ivoire", text: overflow.text,
        steps: stack(overflow, "Flutter", "FastAPI", "Firebase", "Gemini"), icons: ["flutter", "fastapi", "firebase", "gemini"], links: links(overflow, "Appli"),
    },
    {
        id: "jumeau", name: "Jumeau 3D", number: "3D", unit: "Le jumeau numérique d'Overflow", light: WATER, page: captures.jumeau,
        title: "La montée des eaux, simulée dans un quartier",
        text: "Une résidence de Cocody reconstruite en 3D\u00a0: l'eau monte autour des bâtiments selon le scénario de crue choisi.",
        steps: stack(overflow, "React Three Fiber"), icons: ["three", "react"], links: links(overflow, "Jumeau 3D"),
    },
    {
        id: "code", name: "Code", number: "CODE", light: EMERALD, icons: TOOLS,
        title: "Derrière chaque écran, du code",
        text: "La suite montre de vraies lignes de code, puis la liste complète de mes projets.",
        links: [{ label: "Voir GitHub", url: GH }], more: true,
    },
];

// Longueur de défilement de chaque moment, en hauteurs d'écran
const HOLD = 0.12, MOVE = 0.44, EXIT = 0.6;
export const TRACK = (() => {
    let at = 0;
    const parts = STOPS.map((_, i) => {
        const part = { at, hold: HOLD, move: STOPS[i + 1] ? MOVE : EXIT };
        at += part.hold + part.move;
        return part;
    });
    return { parts, length: at };
})();

// Position de défilement (en hauteurs d'écran) -> arrêt, et avancement dans la pause ou le trajet
export function locate(u) {
    const { parts, length } = TRACK, v = Math.min(Math.max(u, 0), length - 1e-4);
    let i = parts.length - 1;
    while (i > 0 && v < parts[i].at) i--;
    const { at, hold, move } = parts[i], d = v - at;
    return d < hold ? { i, rest: d / hold, t: 0 } : { i, rest: 1, t: (d - hold) / move };
}
