// Les matières du phare. Unité : à peu près la hauteur d'un panneau. L'axe du tambour est vertical (y), la lampe est au centre.
// uDrum : l'inclinaison du tambour. uRing : rayon, hauteur couverte par la découpe, sol, hauteur de la lampe. uBeam : où pointe la lampe.

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
const vec3 PAGE = vec3(11.0 / 255.0);
const float TAU = 6.2831853;
uniform vec3 uTint, uEdge, uEye; uniform float uPower, uTime, uBeam; uniform vec4 uRing; uniform mat3 uDrum;
// La lentille de la lampe rassemble la lumière en deux faisceaux opposés, qui tournent
float sweep(float a) { return 0.26 + 1.7 * exp((abs(cos(a - uBeam)) - 1.0) * 15.0); }
`;
const HASH = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
// Ce qui sort du tambour dans la direction de p : la lampe éclaire à travers une découpe déroulée (angle, hauteur)
const PASS = `
uniform sampler2D uMask;
float passed(vec3 p) {
    vec3 q = p * uDrum; float r = length(q.xz), a = atan(q.x, q.z);
    float y = (uRing.w + (q.y - uRing.w) * uRing.x / max(r, 1e-3)) / uRing.y;
    float seen = textureLod(uMask, vec2(a / TAU, y * 0.5 + 0.5), log2(max((1.0 - uRing.x / r) * 4.5, 1.0))).r * smoothstep(1.12, 0.98, abs(y));
    return (r > uRing.x ? seen : 1.0) * sweep(a);
}
`;
// La lumière reste discrète derrière le texte. uText : où il finit (0 à 1), largeur de l'image
const CALM = `
uniform vec2 uText;
float calm(float x) { return mix(0.4, 1.0, smoothstep(uText.x - 0.14, uText.x, x)); }
`;
// Où est un panneau : angle, hauteur, rayon, taille. Puis lacet et tangage pendant le vol.
const PLACE = `
in vec2 aCorner, aDir, aRow; in vec4 aAt; in vec3 aLook; in vec2 aSpin; uniform vec3 uCard;
vec3 pane(out vec2 uv) {
    vec2 h = uCard.xy; float round = 0.09, cut = 0.02;
    vec3 p = vec3(aCorner * (h - round) + aDir * (round - aRow.x * cut), aRow.y * (uCard.z - (1.0 - aRow.x) * cut));
    uv = p.xy / h;
    p *= aAt.w;
    float c = cos(aSpin.y), s = sin(aSpin.y); p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
    float a = aAt.x + aSpin.x; p = vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a));
    return uDrum * (p + vec3(sin(aAt.x) * aAt.z, aAt.y, cos(aAt.x) * aAt.z));
}
`;

// ── Un panneau de verre fumé, gravé d'anneaux, avec le certificat en lettres claires
export const PANE_V = `${HEAD}${PLACE}
uniform mat4 uPV; uniform float uFlip;
out vec3 vP; out vec2 vUv, vRow; flat out vec3 vLook;
void main() {
    vP = pane(vUv); vLook = aLook; vRow = aRow;
    gl_Position = uPV * vec4(vP.x, uFlip > 0.0 ? vP.y : 2.0 * uRing.z - vP.y, vP.z, 1.0);
}`;
export const PANE_F = `${HEAD}
in vec3 vP; in vec2 vUv, vRow; flat in vec3 vLook;       // vRow : sur la face (1) ou l'arête, dehors ou dedans. vLook : numéro, lumière, survol
uniform sampler2DArray uCards; uniform vec3 uCard; uniform float uFlip; out vec4 o;
void main() {
    vec3 eye = vec3(uEye.x, uFlip > 0.0 ? uEye.y : 2.0 * uRing.z - uEye.y, uEye.z);
    vec3 V = normalize(eye - vP), n = cross(dFdx(vP), dFdy(vP)), lamp = uDrum * vec3(0.0, uRing.w, 0.0);
    // Vu par la tranche, un panneau n'a plus de face : sans cette précaution, un seul point raté noircit tout le halo
    float size = length(n); vec3 N = size > 1e-9 ? n / size : V;
    if (dot(N, V) < 0.0) N = -N;
    vec3 to = lamp - vP; float far = length(to); to /= far;
    vec3 q = vP * uDrum; float beam = sweep(atan(q.x, q.z)) * uPower;
    // Le regard qui traverse le verre passe-t-il près de la lampe ?
    vec3 miss = cross(-V, lamp - eye); float hot = exp(-dot(miss, miss) * 0.42) * uPower * 0.7 + beam * 0.24;
    vec2 h = vUv * uCard.xy, edge = uCard.xy - abs(h); float rim = min(edge.x, edge.y);
    // Les anneaux partent du coin, comme dans le logo
    float r = length(h + uCard.xy), g = r / 0.155, w = fwidth(g), wave = abs(fract(g) - 0.5) * 2.0;
    float ring = smoothstep(0.75 - w, 0.75 + w, wave) * (1.0 - smoothstep(0.35, 1.0, w));
    float over = vLook.z, lit = vLook.y;
    vec3 R = reflect(-V, N);
    float glint = smoothstep(0.16, 0.0, abs(R.x * 0.85 + R.y * 0.5 - 0.34)) * 0.5 + smoothstep(0.5, 0.0, abs(R.x + 0.5)) * 0.16;
    float outside = step(0.0, vRow.y), face = smoothstep(0.75, 1.0, vRow.x);
    vec3 c = vec3(0.012, 0.026, 0.022) + uTint * (0.03 + 0.16 * hot + 0.09 * over);
    c += uTint * ring * (0.04 + 0.3 * hot + 0.22 * over) * smoothstep(-1.4, 1.2, vUv.x + vUv.y);
    c += uTint * exp(-rim * 15.0) * (0.2 + 0.9 * hot + 0.8 * over);
    c += glint * vec3(0.6, 0.85, 0.78) * 0.14;
    vec4 card = texture(uCards, vec3(vUv.x * 0.5 + 0.5, 0.5 - vUv.y * 0.5, vLook.x), -0.6) * outside;
    c = c * (1.0 - card.a) + card.rgb * (0.95 + 0.25 * over);
    // La face intérieure, au fond du tambour, reçoit la lampe de plein fouet
    vec3 inner = uTint * (0.03 + beam * max(dot(N, to), 0.0) * (0.5 + 0.5 * ring) * 1.3 / (0.6 + far * far * 0.16)) + vec3(0.8, 1.0, 0.93) * exp(-rim * 22.0) * 0.12 * uPower;
    c = mix(inner, c, outside);
    // Les arêtes polies prennent la lumière
    float grab = pow(max(dot(N, to), 0.0), 1.5);
    vec3 bevel = uTint * (0.16 + beam * 1.1 * grab + 0.5 * hot) + vec3(0.7, 1.0, 0.88) * (pow(grab, 4.0) * beam + glint * 0.5) + uEdge * 0.1 * max(N.y, 0.0);
    c = mix(bevel, c, face) * lit;
    float alpha = mix(1.0, mix(0.8, 0.95 + 0.04 * over, outside), face);
    c = min(c, 1.0 + (c - 1.0) * 0.4);
    if (uFlip < 0.0) c *= exp(-max(vP.y - uRing.z, 0.0) * 1.25) * 0.3;
    o = vec4(max(c, 0.0), alpha);
}`;

// ── La découpe déroulée du tambour
export const MASK_V = `${HEAD}${PLACE}
uniform float uSlip;
void main() {
    vec2 uv; pane(uv); vec2 h = uCard.xy * aAt.w;
    float a = fract(aAt.x / TAU) + uSlip;
    gl_Position = vec4((a + aCorner.x * h.x / (uRing.x * TAU)) * 2.0 - 1.0, (aAt.y + aCorner.y * h.y) / uRing.y, 0.0, abs(aAt.z - uRing.x) < 1.2 ? 1.0 : 0.0);
}`;
export const MASK_F = `${HEAD}
out vec4 o;
void main() { o = vec4(vec3(0.05), 1.0); }`;

// ── Le sol poli : la lumière sortie du tambour y tourne
export const FLOOR_V = `${HEAD}
in vec2 aP; uniform mat4 uPV; out vec3 vP;
void main() { vP = vec3(aP.x * 26.0, uRing.z, min(aP.y * 24.0 - 4.0, uEye.z - 0.6)); gl_Position = uPV * vec4(vP, 1.0); }`;
export const FLOOR_F = `${HEAD}${PASS}${CALM}
in vec3 vP; out vec4 o;
void main() {
    float r = length(vP.xz), lit = passed(vP) * uPower * calm(gl_FragCoord.x / uText.y);
    vec3 c = uTint * lit * (0.72 / (1.0 + r * r * 0.06)) * (0.45 + 0.55 * smoothstep(0.0, uRing.x, r)) * smoothstep(17.0, 5.0, r);
    c += vec3(0.8, 1.0, 0.92) * lit * 0.1 * exp(-r * r * 0.05);
    o = vec4(c, 1.0);
}`;

// ── La lampe : un filament vertical et son halo
export const LAMP_V = `${HEAD}
in vec2 aP; uniform mat4 uPV; uniform vec3 uUp; out vec2 vC;
void main() { vC = aP * 2.6; gl_Position = uPV * vec4(uDrum * vec3(0.0, uRing.w, 0.0) + vec3(1.0, 0.0, 0.0) * vC.x + uUp * vC.y, 1.0); }`;
export const LAMP_F = `${HEAD}
in vec2 vC; out vec4 o;
void main() {
    float y = max(abs(vC.y) - 0.34, 0.0), core = vC.x * vC.x + y * y, r = dot(vC, vC), edge = smoothstep(2.6, 1.0, sqrt(r));
    vec3 c = vec3(1.0) * 2.6 * exp(-core * 260.0) + mix(uTint, vec3(1.0), 0.6) * 1.1 * exp(-core * 26.0);
    c += uTint * (0.34 / (1.0 + r * 1.6)) * edge;
    o = vec4(c * uPower * (0.55 + 0.45 * sweep(0.0)), 0.0);
}`;

// ── L'air autour du tambour : la lumière sort entre les panneaux, en nappes qui tournent
export const AIR_F = `${HEAD}${HASH}${PASS}${CALM}
in vec2 vUv; uniform vec3 uUp, uAhead; uniform vec4 uView; uniform int uSteps; out vec4 o;
void main() {
    vec2 s = (vUv * 2.0 - 1.0 - uView.zw) / uView.xy;
    vec3 dir = normalize(uAhead + vec3(1.0, 0.0, 0.0) * s.x + uUp * s.y);
    float end = uEye.z + 7.0, from = max(uEye.z - uRing.x - 6.5, 0.4), sum = 0.0;
    if (dir.y < 0.0) end = min(end, (uRing.z - uEye.y) / dir.y);
    float jump = max(end - from, 0.0) / float(uSteps), at = from + jump * hash(gl_FragCoord.xy);
    for (int i = 0; i < uSteps; i++) {
        vec3 p = uEye + dir * at; float r = dot(p, p), out1 = smoothstep(uRing.x * 0.96, uRing.x * 1.06, length(p.xz));
        float ahead = max(dot(normalize(p), -dir), 0.0);
        if (out1 > 0.0) sum += passed(p) * out1 / (3.0 + r * 0.55) * (0.35 + 0.65 * ahead * ahead);
        at += jump;
    }
    o = vec4(uTint * sum * jump * uPower * calm(vUv.x), 1.0);
}`;

export const FINAL_F = `${HEAD}${HASH}
in vec2 vUv; uniform sampler2D uScene, uGlow, uRays; uniform vec2 uAt; uniform float uFade; out vec4 o;       // uAt : où l'image s'efface en bas
void main() {
    vec3 c = texture(uScene, vUv).rgb + texture(uGlow, vUv).rgb * 0.62 + texture(uRays, vUv).rgb * 0.6;
    float peak = max(c.r, max(c.g, c.b));
    c = mix(c, vec3(peak), 0.5 * smoothstep(0.85, 3.2, peak));
    c = mix(c, 0.7 + 0.3 * (1.0 - exp(-(c - 0.7) / 0.3)), step(0.7, c));
    c += (hash(gl_FragCoord.xy + 7.0) - 0.5) / 255.0 * 1.5;
    o = vec4(mix(PAGE, c, uFade * smoothstep(1.0, 0.86, vUv.y) * smoothstep(uAt.x, uAt.y, vUv.y)), 1.0);
}`;
