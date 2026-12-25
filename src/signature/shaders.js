// Les matières de la signature. Unité : la hauteur d'une lettre. Le sol est à y = 0, les lettres sont plantées en z = 0,
// la lampe est derrière elles et l'oeil devant. La lumière traverse les lettres, les découpe dans l'air et sur le sol.

const HEAD = `#version 300 es
precision highp float; precision highp int;
const vec3 PAGE = vec3(0.0314);
uniform vec3 uTint, uEdge;                                  // la lumière de la lampe, et la frange du verre
uniform vec3 uEye, uLamp; uniform vec2 uLens, uShift; uniform float uPower;
`;
// L'oeil glisse, mais le plan des lettres reste calé sur la page : elles sont toujours droites et nettes
const EYE = `
vec4 project(vec3 p) { vec3 d = p - uEye; return vec4(d.xy * uLens - uShift * d.z, -d.z * 1.005 - 0.2, -d.z); }
`;
// Ce que les lettres laissent passer, vu depuis la lampe : net près d'elles, de plus en plus flou en s'éloignant
const PASS = `
uniform sampler2D uMask;
float passed(vec3 p) {
    vec3 d = p - uLamp; float k = -uLamp.z / max(p.z - uLamp.z, 1e-3);
    vec2 q = uLamp.xy + d.xy * k;
    float seen = textureLod(uMask, vec2(q.x / 6.8 + 0.5, (q.y + 0.1) / 1.275), log2(max((1.0 - k) * 11.0, 1.0))).r;
    return p.z > 0.0 ? seen : 1.0;
}
`;
const HASH = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
// Deux longues boîtes à lumière devant la scène, qui glissent sur le verre quand l'oeil bouge
const STUDIO = `
float studio(vec3 d) {
    float a = smoothstep(0.1, 0.0, abs(d.y - 0.42 + d.x * 0.1) - 0.05), b = smoothstep(0.3, 0.0, abs(d.x + 0.55));
    return a * 0.55 + b * 0.12 * smoothstep(-0.3, 0.6, d.y);
}
`;
// ── Les lettres : du verre épais, taillé en anneaux comme une lentille de phare
export const GLASS_V = `${HEAD}${EYE}
in vec3 aP; in vec3 aN; uniform vec3 uPose; uniform float uFlip;     // place, cosinus et sinus du pivotement
out vec3 vP; out vec3 vN; out vec2 vQ; out vec2 vFace;                // vFace : vers l'avant, et profondeur dans le verre
vec3 turn(vec3 v) { return vec3(v.x * uPose.y + v.z * uPose.z, v.y, v.z * uPose.y - v.x * uPose.z); }
void main() {
    vP = turn(aP); vP.x += uPose.x; vN = turn(aN);
    vQ = vec2(aP.x + uPose.x, aP.y - 0.5); vFace = vec2(aN.z, aP.z / 0.14);
    gl_Position = project(vec3(vP.x, vP.y * uFlip, vP.z));
}`;
export const GLASS_F = `${HEAD}${HASH}${STUDIO}
in vec3 vP; in vec3 vN; in vec2 vQ; in vec2 vFace;
uniform float uFlip, uRing, uWave; out vec4 o;
// La lumière derrière le verre, à la distance de la lampe
float behind(vec2 h) {
    vec2 d = h - uLamp.xy; float r = dot(d, d);
    return uPower * (2.6 * exp(-r * 16.0) + 0.6 / (1.0 + r * 5.5) + 0.42 / (1.0 + r * 0.6)) + 0.04;
}
void main() {
    vec3 eye = vec3(uEye.x, uEye.y * uFlip, uEye.z), V = normalize(eye - vP), N = normalize(vN);
    vec2 to = uLamp.xy - vP.xy; float near = 1.0 / (1.0 + dot(to, to) * 1.5);
    // Les anneaux : chacun est une petite lentille qui montre à sa façon ce qu'il y a derrière
    float r = length(vQ), g = r / uRing, w = fwidth(g), saw = fract(g) - 0.5;
    vec2 e = vQ / max(r, 1e-3);
    vec2 h = vP.xy + (vP.xy - eye.xy) * (vP.z - uLamp.z) / (eye.z - vP.z) * 0.45 - N.xy * 0.5;
    vec3 seen = vec3(behind(h - e * saw * 1.05), behind(h - e * saw * 1.2), behind(h - e * saw * 1.4));
    float seam = smoothstep(0.5, 0.5 - max(w * 1.6, 0.1), abs(saw));
    vec3 c = mix(uTint, vec3(1.0), clamp(seen.g * 0.42 - 0.1, 0.0, 0.9)) * seen.g * mix(0.3, 1.0, seam);
    float fringe = seen.b - seen.r;
    c += (uEdge - 0.3) * (max(fringe, 0.0) * 1.3 + min(fringe, 0.0) * 0.4);
    // Une onde de lumière parcourt les anneaux
    c += mix(uTint, vec3(1.0), 0.3) * exp(-pow((r - uWave) * 5.0, 2.0)) * (0.25 + seam * (0.5 - saw)) * 1.5 * step(0.0, uWave);
    // Le reflet de devant suit la courbe de chaque anneau
    vec3 n = normalize(N + vec3(e * saw * 0.55, 0.0) * step(0.5, vFace.x)), R = reflect(-V, n);
    float skim = 0.05 + 0.95 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
    c += studio(R) * (skim * 2.4 + 0.1) * mix(vec3(1.0), uTint, 0.4);
    // Une lueur froide venue d'en haut, à gauche : le nom se lit même loin de la lampe
    c += mix(uTint, uEdge, 0.35) * pow(max(dot(n, vec3(-0.42, 0.55, 0.72)), 0.0), 9.0) * 0.36;

    // Les tranches et les arêtes : la lumière voyage dans le verre et ressort par les bords
    float side = 1.0 - smoothstep(0.82, 0.97, abs(vFace.x)), flank = step(abs(vFace.x), 0.2);
    float toward = 0.5 + 0.5 * dot(N.xy, normalize(to + 1e-4));
    vec3 rim = uTint * (0.09 + near * uPower * (0.35 + 2.3 * toward * toward)) + vec3(1.0) * pow(toward, 6.0) * near * near * uPower * 1.6;
    rim += mix(uTint, uEdge, 0.5) * 0.32 * max(dot(N, vec3(-0.5, 0.75, 0.43)), 0.0) * (1.0 - flank * 0.6);
    rim += studio(reflect(-V, N)) * mix(vec3(1.0), uTint, 0.5) * 0.7;
    // Sur la tranche, la lumière entre par l'arrière et se replie dans l'épaisseur
    float fold = 0.5 + 0.5 * sin(vP.y * 13.0 + sin(vP.y * 5.0 + vP.x * 3.0) * 2.2 + vFace.y * 1.4);
    rim *= mix(1.0, mix(1.25, 0.2, smoothstep(-1.0, 0.75, vFace.y)) * (0.72 + 0.5 * fold) + 0.3 * smoothstep(0.72, 1.0, abs(vFace.y)), flank);
    c = mix(c, rim, side) + PAGE * 0.6;
    // Pas trop fort ici : au bord d'une lettre, une lumière extrême ferait des marches d'escalier
    c = min(c, 1.0 + (c - 1.0) * 0.35);
    // Dans le sol, l'image se perd vite
    o = vec4(uFlip > 0.0 ? c : c * exp(-vP.y * 2.6) * 0.75, 1.0);
}`;

// ── La découpe des lettres vue par la lampe, avec le dessin des anneaux
export const MASK_V = `${HEAD}
in vec3 aP; in vec3 aN; uniform vec3 uPose; out vec2 vQ;
void main() {
    vQ = vec2(aP.x + uPose.x, aP.y - 0.5);
    gl_Position = vec4((aP.x * uPose.y + aP.z * uPose.z + uPose.x) / 3.4, (aP.y + 0.1) / 1.275 * 2.0 - 1.0, 0.0, 1.0);
}`;
export const MASK_F = `${HEAD}
in vec2 vQ; uniform float uRing; out vec4 o;
void main() { float s = abs(fract(length(vQ) / uRing) - 0.5); o = vec4(vec3(0.05 + 0.3 * smoothstep(0.3, 0.0, s)), 1.0); }`;

// ── Le sol poli : la lumière y dessine les lettres en ombres longues, et s'y reflète
export const FLOOR_V = `${HEAD}${EYE}
in vec2 aP; out vec3 vP;
void main() { vP = vec3(aP.x * 14.0, 0.0, aP.y > 0.0 ? uEye.z - 0.4 : -9.0); gl_Position = project(vP); }`;
export const FLOOR_F = `${HEAD}${PASS}
in vec3 vP; out vec4 o;
void main() {
    vec3 d = vP - uLamp, v = vP - uEye; float r = dot(d, d), lit = passed(vP);
    vec3 c = uTint * lit * uPower * 0.95 / (0.35 + r * 0.9) * smoothstep(5.2, 0.6, vP.z);
    c += vec3(1.0) * lit * uPower * 0.2 * exp(-r * 0.55);
    // La lampe s'étire en reflet, coupée elle aussi par les lettres
    float t = (uLamp.z - vP.z) / v.z; vec2 h = vP.xy + vec2(v.x, -v.y) * t - uLamp.xy;
    float cut = 1.0;
    if (vP.z > 0.0) { vec2 q = vP.xy + vec2(v.x, -v.y) * (-vP.z / v.z); cut = textureLod(uMask, vec2(q.x / 6.8 + 0.5, (q.y + 0.1) / 1.275), 2.5).r; }
    c += mix(uTint, vec3(1.0), 0.45) * uPower * cut * exp(-h.x * h.x * 14.0 - h.y * h.y * 1.3) * 0.5;
    o = vec4(c + PAGE * 0.35, 0.75);
}`;

// ── La lampe et son halo
export const LAMP_V = `${HEAD}${EYE}
in vec2 aP; out vec2 vC;
void main() { vC = aP * 3.4; gl_Position = project(uLamp + vec3(aP * 3.4, 0.0)); }`;
export const LAMP_F = `${HEAD}
in vec2 vC; uniform float uHigh; out vec4 o;      // uHigh : la hauteur de l'image
void main() {
    float r = dot(vC, vC), edge = smoothstep(3.4, 1.6, sqrt(r)) * smoothstep(1.0, 0.62, gl_FragCoord.y / uHigh);
    vec3 c = vec3(1.0) * 5.0 * exp(-r * 260.0) + mix(uTint, vec3(1.0), 0.55) * 1.1 * exp(-r * 22.0) * edge + uTint * 0.2 / (1.0 + r * 5.0) * edge;
    o = vec4(c * uPower, 0.0);
}`;

// ── Les logos des liens, devenus volumes : leurs vraies couleurs, éclairées par la lampe
export const LOGO_V = `${HEAD}${EYE}
in vec3 aP; in vec3 aN; in vec2 aUv; uniform mat3 uTurn; uniform vec4 uPlace; uniform float uBack;     // uPlace : centre et taille
out vec3 vP; out vec3 vN; out vec2 vUv;
void main() {
    vec3 v = uTurn * vec3(aP.xy, aP.z * uBack) * uPlace.w;
    // Loin de l'axe du regard, on redresse le volume : le logo se voit toujours presque de face
    vec2 slant = (uPlace.xy - uEye.xy) / (uEye.z - uPlace.z);
    v.xy -= v.z * (slant - clamp(slant, -0.28, 0.28));
    vP = uPlace.xyz + v; vN = uTurn * vec3(aN.xy, aN.z * uBack); vUv = aUv;
    gl_Position = project(vP);
}`;
export const LOGO_F = `${HEAD}${STUDIO}
in vec3 vP; in vec3 vN; in vec2 vUv; uniform sampler2D uMap; uniform float uOver, uShow; out vec4 o;
void main() {
    vec4 t = texture(uMap, vUv, -0.5); float a = smoothstep(0.45, 0.75, t.a);
    if (a < 0.05) discard;
    vec3 N = normalize(vN), V = normalize(uEye - vP), L = uLamp - vP, base = t.rgb / max(t.a, 0.01);
    float near = uPower / (1.0 + dot(L, L) * 0.22), low = max(dot(N, normalize(L + vec3(0.0, 0.0, 1.4))), 0.0), rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.5);
    vec3 c = base * (0.34 + 0.62 * max(dot(N, normalize(vec3(-0.35, 0.65, 0.8))), 0.0) + 0.22 * uOver) + (base * 0.6 + 0.4) * uTint * low * near * 1.5;
    c += mix(uTint, vec3(1.0), 0.45) * rim * (0.28 + 0.9 * near + 0.5 * uOver) + studio(reflect(-V, N)) * (0.1 + 0.6 * rim);
    o = vec4(min(c, 1.0 + (c - 1.0) * 0.35), 1.0) * a * uShow;
}`;

// ── L'air devant les lettres : on suit chaque regard et on ajoute la lumière qui a pu passer
export const AIR_F = `${HEAD}${HASH}${PASS}
in vec2 vUv; uniform int uSteps; out vec4 o;
void main() {
    vec3 dir = vec3((vUv * 2.0 - 1.0 - uShift) / uLens, -1.0);
    float end = uEye.z - 0.14, from = 0.0, sum = 0.0, jump;
    if (dir.y < 0.0) end = min(end, uEye.y / -dir.y);
    from = max(end - 3.4, 0.2); jump = (end - from) / float(uSteps);
    float at = from + jump * hash(gl_FragCoord.xy), len = length(dir);
    for (int i = 0; i < uSteps; i++) {
        vec3 p = uEye + dir * at, d = p - uLamp; float r = dot(d, d);
        float cosine = dot(d, -dir) / (sqrt(r) * len);
        sum += passed(p) / (0.4 + r) * (0.25 + 0.75 * pow(max(cosine, 0.0), 3.0));
        at += jump;
    }
    o = vec4(uTint * sum * jump * uPower, 1.0);
}`;

export const FINAL_F = `${HEAD}${HASH}
in vec2 vUv; uniform sampler2D uScene, uGlow, uRays; uniform float uFade; out vec4 o;
void main() {
    vec3 c = texture(uScene, vUv).rgb + (texture(uGlow, vUv).rgb * 0.75 + texture(uRays, vUv).rgb * 0.6) * smoothstep(1.0, 0.62, vUv.y);
    float peak = max(c.r, max(c.g, c.b));
    c = mix(c, vec3(peak), 0.5 * smoothstep(0.85, 3.2, peak));
    c = mix(c, 0.7 + 0.3 * (1.0 - exp(-(c - 0.7) / 0.3)), step(0.7, c));
    c += (hash(gl_FragCoord.xy + 7.0) - 0.5) / 255.0 * 1.5;
    o = vec4(mix(PAGE, c, uFade * smoothstep(0.0, 0.18, vUv.y)), 1.0);
}`;
