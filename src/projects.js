// Mes projets : textes, liens, captures et code.
// Les captures sont en WebP sans perte : exactement les pixels des PNG d'origine, gardés à côté.
import gvip from "./assets/projets/gvip.webp";
import risques from "./assets/interfaces/gvip-dashboard.webp";
import starpole from "./assets/interfaces/starpole-web.webp";
import accueil from "./assets/interfaces/starpole-app-accueil.webp";
import alertes from "./assets/interfaces/starpole-app-alertes.webp";
import messages from "./assets/interfaces/starpole-app-messagerie.webp";
import phone from "./assets/interfaces/starpole-phone.webp";
import esatic from "./assets/projets/esatic.webp";
import overflow from "./assets/interfaces/overflow-app.webp";
import jumeau from "./assets/interfaces/overflow-3d.webp";
import kiyotaka from "./assets/projets/kiyotaka.webp";
import ecosmart from "./assets/projets/ecosmart.webp";
import allonsbara from "./assets/projets/allonsbara.webp";

const GH = "https://github.com/fresnel2006";
const code = (repo, label) => ({ label, url: `${GH}/${repo}` });
const live = (url, label = "Voir le site en direct") => ({ label, url, live: true });

// Les écrans de la visite, dans l'ordre. size : largeur et hauteur de l'image, connues avant de la charger.
export const captures = {
    gvip: { src: gvip, size: [1280, 800], title: "GVIP, la plateforme de colis" },
    risques: { src: risques, size: [1280, 800], title: "GVIP, le tableau des risques" },
    starpole: { src: starpole, size: [1917, 908], title: "StarPole, le site web" },
    accueil: { src: accueil, size: [1011, 662], title: "StarPole, l'accueil de l'appli" },
    alertes: { src: alertes, size: [1021, 662], title: "StarPole, la carte des alertes" },
    messages: { src: messages, size: [1100, 722], title: "StarPole, la messagerie et le profil" },
    esatic: { src: esatic, size: [1280, 800], title: "ESATIC Évaluations" },
    overflow: { src: overflow, size: [1116, 521], title: "Overflow, l'appli mobile" },
    jumeau: { src: jumeau, size: [1908, 916], title: "Overflow, le jumeau numérique 3D" },
};
export const shots = Object.values(captures);

// counts : les chiffres du projet, ou ce qu'il est.
// features : ce que fait l'application. stack : comment elle est construite.
// code : [vraie ligne du dépôt, ce qu'elle devient dans l'application, icône]
// screen : ce qui s'affiche sur l'appareil de la scène 3D. Sans capture, le logo sur son fond.
// GVIP vient de mon stage : ni lien vers le code, ni ligne de code, et donc pas de scène 3D.
export const projects = [
    {
        title: "GVIP\u00a0: colis entre Abidjan et la France",
        short: "GVIP",
        category: "web",
        kind: "Site web en ligne",
        tool: "react",
        counts: [["4", "espaces utilisateurs"], ["2", "pays reliés"], ["100 %", "déployé sur Vercel"]],
        intro: "Une plateforme web complète, en production, qui organise le dépôt et la récupération de colis entre Abidjan et la France.",
        text: "Envoyer un colis entre la Côte d'Ivoire et la France, c'est souvent des files d'attente, des appels et des messages WhatsApp pour savoir quand passer. GVIP remplace tout ça par une prise de rendez-vous en ligne, avec des notifications par e-mail à chaque étape.",
        features: [
            ["calendar", "Espace client", "Réservation d'un créneau de dépôt ou de retrait, suivi et modification du rendez-vous."],
            ["truck", "Espace partenaire", "Les compagnies de transport gèrent leurs rendez-vous et leur activité."],
            ["admin", "Espace administrateur", "Gestion des compagnies partenaires et suivi global de l'activité."],
            ["chartLine", "Tableau des risques", "Dashboard alimenté par une API FastAPI externe pour anticiper les incidents."],
        ],
        stack: [
            { name: "React + Vite", detail: "Interface", icon: "react" },
            { name: "Firebase", detail: "Auth · Realtime DB · Storage", icon: "firebase" },
            { name: "Cloud Functions", detail: "E-mails de notification", icon: "envelope" },
            { name: "FastAPI", detail: "Analyse des risques", icon: "fastapi" },
        ],
        tags: ["React", "Firebase", "FastAPI"],
        links: [live("https://govip-web-site.vercel.app")],
    },
    {
        title: "StarPole\u00a0: entraide de quartier",
        short: "StarPole",
        category: "mobile",
        kind: "Appli mobile et site web",
        tool: "flutter",
        counts: [["3", "interfaces"], ["6", "fonctionnalités clés"], ["Temps réel", "entre l'appli et le site"]],
        intro: "Appli mobile, site web et console d'administration pour Abidjan\u00a0: alerter ses voisins, demander de l'aide, donner. Projet de l'ESATIC.",
        text: "Quand quelqu'un fait un malaise ou a besoin d'un coup de main, l'information se perd dans des groupes WhatsApp débordés. StarPole prévient en un geste les voisins les plus proches, qui peuvent répondre «\u00a0J'arrive\u00a0».",
        features: [
            ["bell", "Alertes d'urgence", "Les voisins proches sont prévenus par notification push."],
            ["care", "Aides & dons", "Demander un coup de main ou donner ce qui ne sert plus."],
            ["place", "Carte des alertes", "Toutes les alertes du quartier sur une carte Mapbox."],
            ["comments", "Messagerie & appels", "Discuter et s'appeler entre voisins, directement dans l'appli."],
            ["star", "Note de confiance", "Chaque aidant est noté pour rassurer la communauté."],
            ["gauge", "Console admin", "Tableau de bord, modération des alertes et export CSV."],
        ],
        stack: [
            { name: "Flutter", detail: "Appli Android", icon: "flutter" },
            { name: "React + Vite", detail: "Site web & console admin", icon: "react" },
            { name: "Firebase", detail: "Auth · Firestore · FCM", icon: "firebase" },
            { name: "Mapbox", detail: "Cartes des alertes", icon: "mapbox" },
        ],
        tags: ["Flutter", "Firebase", "FastAPI", "React"],
        links: [live("https://starpole-web.web.app"), code("Starpole", "Appli"), code("starpole_backend", "API"), code("starpole_frontend", "Console admin"), code("starpole_site_web", "Site web")],
        code: [
            ["Future<void> publier({", "Publier une alerte", "bell"],
            ["messaging.send_each_for_multicast(message)", "Prévenir les voisins proches", "users"],
            ["Future<void> accepter(String id);", "Répondre «\u00a0J'arrive\u00a0»", "care"],
            ["Stream<List<Alerte>> alertes();", "Carte des alertes", "place"],
            ["Future<SessionAppel> appeler(", "Appeler dans l'appli", "call"],
        ],
        screen: { src: phone, size: [299, 652] },
    },
    {
        title: "ESATIC Évaluations",
        short: "ESATIC",
        category: "web",
        kind: "Site web en ligne",
        tool: "react",
        counts: [["4", "espaces utilisateurs"], ["5", "langages exécutés"], ["Auto", "correction"]],
        intro: "Plateforme d'examens et de devoirs en ligne de l'ESATIC, en ligne et testable en direct.",
        text: "Un examen de programmation sur papier, c'est du code qu'on ne peut pas tester, et des heures de correction pour les enseignants. Ici, les étudiants composent sur ordinateur, lancent leur code et la plateforme corrige automatiquement.",
        features: [
            ["code", "Éditeur & terminal", "Un vrai éditeur de code (Monaco) et un terminal pour chaque question."],
            ["play", "Code exécuté en direct", "Python, JavaScript, PHP, SQL et C tournent dans le navigateur, isolés."],
            ["wand", "Correction automatique", "QCM, tests cachés et requêtes SQL corrigés en un clic."],
            ["shield", "Examens sécurisés", "Plein écran surveillé\u00a0: avertissement, puis copie envoyée automatiquement."],
            ["pdf", "Bulletins PDF", "Moyennes, rang et code de vérification d'authenticité."],
            ["users", "4 espaces", "Étudiant, enseignant, surveillant et administration."],
        ],
        stack: [
            { name: "React + Vite", detail: "Interface", icon: "react" },
            { name: "Monaco Editor", detail: "Éditeur de code", icon: "vscode" },
            { name: "Web Workers", detail: "Pyodide · sql.js", icon: "python" },
            { name: "Vercel", detail: "Hébergement", icon: "vercel" },
        ],
        tags: ["React", "Vite", "Monaco Editor", "Vercel"],
        links: [live("https://esatic-nu.vercel.app")],
        code: [
            ["monaco.editor.create(hostRef.current, {", "Un vrai éditeur de code", "code"],
            ["new Worker(url, { type })", "Code exécuté en direct", "play"],
            ["documentElement.requestFullscreen()", "Examen surveillé", "shield"],
        ],
        screen: { src: esatic, size: [1280, 800], bar: "esatic-nu.vercel.app" },
    },
    {
        title: "Overflow\u00a0: prévention des inondations",
        short: "Overflow",
        category: "mobile",
        kind: "Appli mobile et jumeau 3D",
        tool: "three",
        counts: [["Projet APP3 de l'ESATIC"]],
        intro: "Application citoyenne de prévention des inondations en Côte d'Ivoire, avec l'équipe Overflow Minds.",
        text: "À chaque saison des pluies, des quartiers d'Abidjan sont inondés sans prévenir. Overflow donne aux habitants le niveau de l'eau près de chez eux, les zones à risque et une alerte dès que le danger monte.",
        features: [
            ["water", "Niveau d'eau en temps réel", "Relevés des stations rafraîchis automatiquement."],
            ["place", "Carte des zones à risque", "Les quartiers exposés aux inondations, sur une carte."],
            ["alert", "Alertes & signalements", "Notifications push et signalements des citoyens."],
            ["robot", "Assistant IA", "Des conseils de prévention grâce à Gemini."],
            ["cube", "Jumeau numérique 3D", "Simulation de la montée des eaux en 3D."],
            ["rain", "Météo", "Prévisions intégrées pour anticiper les pluies."],
        ],
        stack: [
            { name: "Flutter", detail: "Appli mobile", icon: "flutter" },
            { name: "FastAPI", detail: "API des stations", icon: "fastapi" },
            { name: "Firebase", detail: "Auth · Firestore · FCM", icon: "firebase" },
            { name: "Gemini", detail: "Assistant IA", icon: "gemini" },
            { name: "React Three Fiber", detail: "Jumeau numérique 3D", icon: "three" },
        ],
        tags: ["Flutter", "FastAPI", "Firebase", "React Three Fiber"],
        links: [code("overflow", "Appli"), code("APP-3", "Jumeau 3D")],
        code: [
            ["stationHistoryProvider(s.id)", "Niveau d'eau en direct", "water"],
            ["_map.move(LatLng(s.lat, s.lon), 15);", "Carte des zones à risque", "place"],
            ["callNumber(c.number)", "Numéros d'urgence", "call"],
            ["_send(String text, {bool retry = false})", "Assistant IA", "robot"],
            ["setLevel(levelM: number) {", "Jumeau numérique 3D", "cube"],
        ],
        screen: { src: jumeau, size: [1908, 916], bar: "Jumeau numérique 3D" },
    },
    {
        title: "Gestion de production industrielle",
        short: "Usine",
        category: "web",
        kind: "Application web",
        tool: "python",
        counts: [["Projet Agile ESATIC"]],
        intro: "Suivre une usine entière depuis une seule application.",
        text: "Application de gestion d'usine\u00a0: ateliers, lignes et lots de production, opérateurs et équipes, machines, maintenances, incidents, stock de pièces et fournisseurs. Accès par rôles et tableau de bord.",
        tags: ["React", "Django", "FastAPI", "Supabase"],
        links: [code("usine_frontend", "Application"), code("usine_backend", "API")],
        code: [
            ["require_roles(*roles: str)", "Accès par rôles", "lock"],
            ["_activite_lot(lot: models.LotProduction)", "Suivi des lots", "industry"],
            ["piece.quantite_stock -= quantite", "Stock de pièces", "stock"],
            ["<= settings.seuil_stock_faible", "Alerte de stock faible", "alert"],
        ],
        screen: { icon: "industry", name: "Gestion de l'usine", size: [1280, 800], ground: "#0d1524", bar: "Gestion de l'usine" },
    },
    {
        title: "Kiyotaka's Food",
        short: "Kiyotaka's Food",
        category: "mobile",
        kind: "Appli mobile",
        tool: "flutter",
        counts: [["Écosystème complet"]],
        intro: "Commande de repas pour les étudiants de mon école, sans file d'attente.",
        text: "Une appli étudiants, un gestionnaire de commandes en temps réel pour la cuisine et une API FastAPI.",
        tags: ["Flutter", "Supabase", "FastAPI", "MySQL"],
        links: [code("kiyotaka-s-food", "Appli"), code("gestionnaire-des-commandes-kiyotaka-s-food", "Gestionnaire"), code("kiyotaka_s_food_api", "API")],
        code: [
            ["await commander_nourriture();", "Commander un repas", "meal"],
            ["@app.post(\"/enregistrer_commande\")", "Commande enregistrée", "save"],
            ["@app.get(\"/ensemble_des_commandes\")", "La cuisine voit tout", "gauge"],
            ["sauvegarder_produit_favoris()async{", "Plats favoris", "star"],
        ],
        screen: { src: kiyotaka, logo: 1.45, size: [540, 1130], ground: "#ffffff" },
    },
    {
        title: "EcoSmart\u00a0: gestion des déchets",
        short: "EcoSmart",
        category: "mobile",
        kind: "Deux applis mobiles",
        tool: "flutter",
        counts: [["Hackathon 2026"]],
        intro: "Les citoyens d'Abidjan signalent les déchets, les conducteurs viennent les chercher.",
        text: "Les signalements arrivent sur une carte Mapbox, avec des zones classées par urgence et des badges. Une seconde appli guide les conducteurs de collecte.",
        tags: ["Flutter", "Mapbox", "FastAPI", "MySQL"],
        links: [code("gestion_dechets_utilisateurs", "Citoyens"), code("gestion_dechets_conducteur", "Conducteurs"), code("api_gestion_dechets", "API")],
        code: [
            ["Future <void> prendre_photo() async {", "Photo du déchet", "camera"],
            ["Future <void> envoyer_rapport()async{", "Signalement envoyé", "alert"],
            ["late MapboxMap _mapboxMap;", "Carte des déchets", "map"],
            ["@app.post(\"/prendre_trajet\")", "Trajet de collecte", "truck"],
        ],
        screen: { src: ecosmart, logo: 1.35, size: [540, 1130], ground: "#44863e" },
    },
    {
        title: "AllonsBara\u00a0: trouver un répétiteur",
        short: "AllonsBara",
        category: "mobile",
        kind: "Appli mobile",
        tool: "flutter",
        counts: [["Géolocalisation"]],
        intro: "Mise en relation avec des répétiteurs près de chez soi.",
        text: "Profils, recherche, carte Mapbox avec géolocalisation et messagerie.",
        tags: ["Flutter", "Mapbox", "Geolocator"],
        links: [code("AllonsBara")],
        code: [
            ["geo.Geolocator.getCurrentPosition();", "Autour de moi", "place"],
            ["await addMarker(longitude, latitude);", "Répétiteurs sur la carte", "map"],
            ["var pages=[AcceuilPage(),ChatPage()", "Messagerie", "comments"],
        ],
        screen: { src: allonsbara, logo: 0.86, size: [540, 1130], ground: "#f4f7fa" },
    },
    {
        title: "Traducteur Français → Baoulé",
        short: "Traducteur",
        category: "mobile",
        counts: [["Langue ivoirienne"]],
        intro: "Traduire entre le français et le baoulé, et apprendre la langue.",
        text: "Application mobile de traduction dans les deux sens entre le français et le baoulé, une langue parlée en Côte d'Ivoire. On traduit des mots et des phrases tout en progressant dans la langue.",
        tags: ["Flutter", "Supabase", "Dart"],
        links: [code("traducteur-de-langue")],
    },
    {
        title: "Cacao ivoirien & déforestation",
        short: "Cacao",
        category: "data",
        counts: [["38 Mo", "de données Trase"]],
        intro: "Suivre le cacao ivoirien, des départements aux exportateurs.",
        text: "Analyse du dataset Trase sur les exportations de cacao\u00a0: départements, coopératives, exportateurs et déforestation liée. Requêtes SQL directement sur le CSV avec DuckDB.",
        tags: ["Python", "DuckDB", "Pandas", "SQL"],
        links: [code("analyse-cacao-cote-divoire")],
        code: [
            ["select * from cote_divoire_cocoa_v1_2_0.csv", "Le fichier CSV lu en SQL, sans base à installer"],
            ["lower(trim(exporter)) as exporter", "Des noms d'exportateurs uniformisés"],
            ["land_use>=0 and land_use is not null", "Les valeurs manquantes ou impossibles écartées"],
        ],
    },
    {
        title: "Nettoyage de données réelles",
        short: "Nettoyage",
        category: "data",
        counts: [["Data cleaning"]],
        intro: "Une série de pipelines qui rendent des fichiers exploitables.",
        text: "Ventes Nike et StockX, dépenses finance et données RH, consoles de jeux vidéo. Normalisation, dédoublonnage, typage et requêtes SQL.",
        tags: ["Pandas", "PySpark", "DuckDB"],
        links: [code("nettoyage-finance-rh", "Finance & RH"), code("nettoyage-ventes-nike", "Nike"), code("nettoyage-donnees-stockx", "StockX")],
    },
];
