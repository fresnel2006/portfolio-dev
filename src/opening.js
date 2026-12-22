// Ouverture partagée entre le badge (qui pend seul à l'écran) et l'essaim (qui construit le site)
export const opening = {
    on: false,      // l'ouverture est en cours
    failed: false,  // pas de WebGL : le site s'affiche sans attendre
    ready: false,   // le badge est à l'écran
    seen: false,    // le coup est donné : le site peut démarrer
    leave() { },    // le badge rejoint sa place
};
