// Utilitaires d'animation partagés par les composants.

export const prefersReducedMotion = () =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
