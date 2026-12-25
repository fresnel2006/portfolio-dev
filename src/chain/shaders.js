// Matières de la scène. Tout suit un axe, s : le code tourne en désordre (s < 0), traverse l'anneau (s = 0),
// puis repart en lignes droites vers l'appareil (s > 0). Les couleurs peuvent dépasser 1 : la finition en fait de la lumière.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
const vec3 GREEN = vec3(0.063, 0.725, 0.506), MINT = vec3(0.62, 1.0, 0.86), BLUE = vec3(0.34, 0.58, 1.0), PAGE = vec3(11.0 / 255.0);
`;
const HASH = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;
// Trajet d'un grain, dans le repère de la chaîne : (s, largeur, profondeur)
// uLanes : demi-hauteur des lignes, profondeur, écart entre couches
const FLOW = `
uniform mat4 uPV, uFlow, uSeen; uniform float uTime, uRadius, uSpeed, uSway, uEnds; uniform vec2 uSpan; uniform vec3 uLanes, uMouse; uniform vec4 uQuiet[3]; uniform float uCalm; uniform vec2 uRes;
vec3 route(float s, vec4 k, vec2 lane) {
    vec2 p = vec2(lane.x * uLanes.x, uLanes.y - lane.y * uLanes.z);
    if (s < 2.3) {
        float q = max(-s, 0.0), wild = smoothstep(0.3, 3.4, q);
        // Le tourbillon se resserre et accélère vers l'anneau, puis s'arrête net : l'anneau remet tout droit
        float a = k.y + 5.4 * q / (1.5 + q) + 0.26 * q + uSway * wild, r = k.z * uRadius * (0.84 + 0.13 * q);
        p = mix(r * vec2(sin(a), cos(a)), p, smoothstep(0.0, 2.3, s));
        if (wild > 0.0) p += wild * 0.24 * vec2(sin(s * 1.7 + k.w * 30.0 + uTime * 0.7), cos(s * 1.3 + k.y * 40.0 - uTime * 0.6));
    }
    return vec3(s, p);
}
float ends(float s) { return smoothstep(uSpan.x, uSpan.x + 2.5, s) * smoothstep(uEnds, uEnds - 2.6, s); }
// Ce qui vole ne gêne ni les textes de la page, ni le code tant qu'il y en a à lire
float within(vec2 p, vec4 zone) { vec2 a = smoothstep(zone.zw + vec2(0.08, 0.16), zone.zw, abs(p - zone.xy)); return a.x * a.y; }
float hush(vec4 at) {
    vec2 p = at.xy / at.w;
    return 1.0 - max(0.9 * max(within(p, uQuiet[0]), within(p, uQuiet[1])), 0.72 * uCalm * within(p, uQuiet[2]));
}
// Les signes s'écartent sous la souris
vec4 dodge(vec4 at) {
    vec2 wide = vec2(uRes.x / uRes.y, 1.0), d = (at.xy / at.w - uMouse.xy) * wide;
    return vec4(at.xy + d / wide * exp(-dot(d, d) * 26.0) * uMouse.z * at.w, at.zw);
}
`;
// Le métal reflète un studio : une verrière au-dessus, la lumière bleue du côté du code, verte du côté de l'application
const METAL = `
uniform vec3 uWay; uniform float uWarm;
const vec3 KEY = vec3(-0.28, 0.75, 0.6);
vec3 studio(vec3 r) {
    float way = dot(r, uWay), strip = smoothstep(0.17, 0.0, abs(r.y - 0.36 - 0.2 * r.x)) * smoothstep(-0.3, 0.5, r.z);
    return vec3(0.3, 0.36, 0.34) * smoothstep(0.1, 1.0, r.y + 0.3 * r.z) + vec3(0.86, 1.0, 0.95) * strip
        + GREEN * smoothstep(0.1, 1.0, way) * 0.9 + BLUE * smoothstep(0.1, 1.0, -way) * 0.6 * uWarm;
}
vec3 metal(vec3 N, vec3 V, vec3 tone) {
    float edge = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
    return tone * (0.35 + 0.65 * max(dot(N, KEY), 0.0)) + studio(reflect(-V, N)) * (0.18 + 0.82 * edge) + pow(max(dot(N, normalize(V + KEY)), 0.0), 60.0) * 0.8;
}
`;

// ── Lueurs du fond : verte autour de l'anneau et derrière l'appareil, un peu de bleu du côté du code
export const HAZE_V = `${HEAD}
in vec2 aP; out vec2 vP;
void main() { vP = aP; gl_Position = vec4(aP, 0.0, 1.0); }`;
export const HAZE_F = `${HEAD}${HASH}
in vec2 vP; uniform vec2 uAt, uEnd, uSize; uniform float uTall, uFlash; out vec4 o;
void main() {
    vec2 q = (vP - uAt) / uSize, e = (vP - uEnd) / uSize, w = (vP - uAt + (uTall > 0.5 ? vec2(0.0, -1.5) : vec2(2.4, 0.0)) * uSize) / uSize;
    float g = exp(-dot(q, q) * 1.5) * 0.13 + exp(-dot(q * vec2(0.42, 0.8), q * vec2(0.42, 0.8)) * 1.3) * 0.055 + exp(-dot(e, e) * 0.9) * (0.06 * (1.0 - uTall) + uFlash * 0.2);
    o = vec4(PAGE + GREEN * g + BLUE * exp(-dot(w, w) * 0.45) * 0.045 + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

// ── Une plaque de verre : une ligne de code avant l'anneau, une fonction de l'application après
export const TILE_V = `${HEAD}
in vec2 aCorner; in vec2 aDir; in vec2 aRow;     // coin, direction dans l'arrondi, (retrait du biseau, avant ou arrière)
uniform mat4 uPV, uWorld, uPose; uniform vec3 uHalf, uAxis;
out vec2 vUv; out vec3 vN; out vec3 vP; out vec2 vS; out float vFront;
const float ROUND = 0.075, BEVEL = 0.02;
void main() {
    vec3 p = vec3(aCorner * (uHalf.xy - ROUND) + aDir * (ROUND - BEVEL * aRow.x), aRow.y * (uHalf.z - BEVEL * (1.0 - aRow.x)));
    vec4 g = uPose * vec4(p, 1.0), w = uWorld * g;
    vUv = p.xy / uHalf.xy * 0.5 + 0.5; vFront = aRow.x * aRow.y;
    vN = mat3(uWorld) * mat3(uPose) * vec3(aDir * (1.0 - aRow.x), aRow.y * aRow.x + 1e-4);
    vP = w.xyz; vS = vec2(dot(g.xyz, uAxis), dot(g.xy, uAxis.yx));
    gl_Position = uPV * w;
}`;
export const TILE_F = `${HEAD}${HASH}${METAL}
in vec2 vUv; in vec3 vN; in vec3 vP; in vec2 vS; in float vFront;
uniform sampler2D uMap; uniform vec4 uArea; uniform vec3 uRing, uHalf; uniform float uSide, uPower, uCaret, uLock, uCut;
out vec4 o;
const float ROUND = 0.075;
void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y), p = (vUv * 2.0 - 1.0) * uHalf.xy, q = abs(p) - uHalf.xy + ROUND;
    float face = step(0.5, vFront);
    // Pendant que la ligne s'écrit, rien n'apparaît après le curseur
    vec4 ink = texture(uMap, mix(uArea.xy, uArea.zw, uv), -0.6) * face * (uCaret < 0.0 ? 1.0 : step(p.x, uHalf.x - 0.1));
    // Le code et la fonction se touchent dans l'anneau, le long de la même ligne brisée : chacun n'existe que de son côté
    float s = vS.x - (hash(vec2(floor(vS.y * 26.0), 3.0)) - 0.5) * 0.16;
    if (uCut >= 1.0 && s * uSide < 0.0) discard;
    vec3 N = normalize(vN), V = normalize(-vP), R = uRing - vP;
    float d = max(dot(N, KEY), 0.0), rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0), ring = max(dot(N, normalize(R)), 0.0) / (1.0 + dot(R, R) * 0.9);
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ROUND, line = smoothstep(0.011, 0.003, abs(sd + 0.034)), glow = exp(sd * 15.0);
    vec3 c;
    if (uSide < 0.0) {
        // Une ligne d'éditeur : ardoise sombre, filet bleu, et le curseur qui écrit
        c = vec3(0.017, 0.028, 0.05) * (0.7 + 0.7 * d) + studio(reflect(-V, N)) * (0.05 + 0.4 * rim) + BLUE * (glow * 0.17 + line * face * 0.16);
        c += vec3(0.85, 0.93, 1.2) * max(uCaret, 0.0) * step(abs(p.x - uHalf.x + 0.085), 0.011) * step(abs(p.y), uHalf.y * 0.5) * face;
    } else {
        // Une fonction : un verre net, filet de lumière au bord
        c = mix(vec3(0.006, 0.095, 0.07), vec3(0.018, 0.27, 0.19), vUv.y) * (0.6 + 0.6 * d) + studio(reflect(-V, N)) * (0.07 + 0.6 * rim);
        c += GREEN * (glow * 0.34 + line * face * 0.4) + MINT * uLock * (0.09 + glow * 0.5);
    }
    c = c * (1.0 - ink.a) + ink.rgb * 1.1;
    c += GREEN * ring * (uSide < 0.0 ? 0.5 : 0.3) + mix(GREEN, MINT, 0.5) * exp(-abs(s) * 26.0) * 2.0 * uCut;
    o = vec4(c, 1.0) * uPower;
}`;

// ── L'anneau : métal sombre, une ligne de lumière qui tourne à l'intérieur
export const HOOP_V = `${HEAD}
in vec3 aP; in vec3 aN; in vec2 aUv;
uniform mat4 uPV, uM; out vec3 vN; out vec3 vP; out vec2 vUv;
void main() { vec4 w = uM * vec4(aP, 1.0); vP = w.xyz; vN = mat3(uM) * aN; vUv = aUv; gl_Position = uPV * w; }`;
export const HOOP_F = `${HEAD}${METAL}
in vec3 vN; in vec3 vP; in vec2 vUv;
uniform float uTime, uPulse, uGlow; out vec4 o;
void main() {
    vec3 N = normalize(vN), V = normalize(-vP);
    float inner = smoothstep(0.17, 0.05, abs(vUv.y - 0.5)), run = 0.5 + 0.5 * sin(vUv.x * 6.2832 * 3.0 - uTime * 2.6);
    vec3 lit = mix(GREEN, MINT, 0.2 + 0.6 * run) * (0.9 + 0.7 * run + uPulse * 1.8);
    // Un arc fin est tout entier de la lumière, plus vive en tête
    vec3 arc = mix(GREEN, MINT, vUv.x) * (0.12 + 1.5 * pow(vUv.x, 3.0) + uPulse * 0.8);
    o = vec4(mix(mix(metal(N, V, vec3(0.05, 0.06, 0.058)), lit, inner), arc, uGlow), 1.0);
}`;

// ── Les mâchoires autour de l'anneau : elles respirent, s'écartent au passage d'une ligne, une lumière court de l'une à l'autre
export const BLOCK_V = `${HEAD}
in vec3 aP; in vec3 aN;
uniform mat4 uPV, uM; uniform float uCount, uTime, uPulse, uOpen;
out vec3 vN; out vec3 vP; out vec3 vQ; flat out float vLit;
void main() {
    float i = float(gl_InstanceID), k = i / uCount, tall = mod(i, 4.0) < 0.5 ? 1.0 : 0.5, high = abs(fract(k + 0.5) - 0.5) * 2.0;
    float a = (k + uTime * 0.006) * 6.2831853 + aP.x * 2.45 / uCount, open = smoothstep(high * 0.5, high * 0.5 + 0.5, uOpen);
    float r = 1.125 + 0.012 * sin(uTime * 1.4 + k * 25.1327) + 0.07 * uPulse * (0.6 + 0.4 * cos(k * 50.265)) + (1.0 - open) * 0.9 + (aP.y * 0.5 + 0.5) * 0.15 * tall;
    vec4 w = uM * vec4(aP.z * (0.05 + 0.03 * tall), cos(a) * r, sin(a) * r, 1.0);
    vN = mat3(uM) * vec3(aN.z, cos(a) * aN.y - sin(a) * aN.x, sin(a) * aN.y + cos(a) * aN.x);
    vP = w.xyz; vQ = aP;
    vLit = (pow(0.5 + 0.5 * cos((k * 2.0 - uTime * 0.2) * 6.2831853), 9.0) + uPulse * 1.1) * open;
    gl_Position = uPV * w;
}`;
export const BLOCK_F = `${HEAD}${METAL}
in vec3 vN; in vec3 vP; in vec3 vQ; flat in float vLit; out vec4 o;
void main() {
    float slot = smoothstep(0.5, 0.38, abs(vQ.x)) * max(smoothstep(0.5, 0.36, abs(vQ.y)) * step(0.97, abs(vQ.z)), smoothstep(0.34, 0.22, abs(vQ.z)) * step(0.97, vQ.y));
    vec3 c = metal(normalize(vN), normalize(-vP), vec3(0.055, 0.066, 0.063)) + GREEN * smoothstep(-0.4, -1.0, vQ.y) * (0.35 + vLit * 0.6);
    o = vec4(mix(c, mix(GREEN, MINT, 0.15 + 0.5 * min(vLit, 1.0)) * (0.2 + 2.1 * vLit), slot), 1.0);
}`;

// ── La graduation, comme le cadran d'un appareil de mesure
export const DIAL_V = `${HEAD}
in vec2 aP; uniform mat4 uPV, uM; uniform float uCount, uTime, uOpen; out float vA;
void main() {
    float i = float(gl_InstanceID), k = i / uCount, big = mod(i, 10.0) < 0.5 ? 1.0 : 0.0, a = (k - uTime * 0.01) * 6.2831853;
    float r = 1.365 + (aP.y * 0.5 + 0.5) * mix(0.022, 0.06, big), w = aP.x * mix(0.0032, 0.0055, big);
    vA = (0.22 + 0.5 * big + 0.9 * pow(0.5 + 0.5 * cos((k + uTime * 0.09) * 6.2831853), 24.0)) * smoothstep(0.6, 1.0, uOpen - 0.3 * k);
    gl_Position = uPV * uM * vec4(0.0, cos(a) * r - sin(a) * w, sin(a) * r + cos(a) * w, 1.0);
}`;
export const DIAL_F = `${HEAD}
in float vA; out vec4 o;
void main() { o = vec4(GREEN * vA, 0.0); }`;

// ── Le passage tendu dans l'anneau : des filaments y tournent, une onde part du centre à chaque ligne
export const VEIL_V = `${HEAD}
in vec2 aP; uniform mat4 uSeen; uniform float uRadius; out vec2 vQ;
void main() { vQ = aP * 2.7; gl_Position = uSeen * vec4(0.0, vQ * uRadius, 1.0); }`;
export const VEIL_F = `${HEAD}
in vec2 vQ; uniform float uTime, uPulse; uniform vec2 uWave; out vec4 o;
void main() {
    float r = length(vQ), a = atan(vQ.y, vQ.x), l = log(r + 0.12), inside = 1.0 - smoothstep(0.93, 0.97, r);
    float arms = 0.5 + 0.5 * sin(a * 3.0 + l * 5.0 + uTime * 1.5 + 1.1 * sin(r * 8.0 - uTime * 1.7));
    arms *= 0.45 + 0.55 * sin(a * 8.0 - l * 9.0 - uTime * 1.1);
    float g = inside * (0.02 + 0.16 * max(arms, 0.0) * smoothstep(0.0, 0.85, r) + 0.42 * pow(r, 9.0) + uPulse * 0.07 * exp(-r * r * 2.5));
    g += smoothstep(0.97, 1.04, r) * exp(-(r - 1.0) * 6.0) * (0.24 + 0.4 * uPulse) * smoothstep(2.6, 1.6, r);
    float edge = (r - uWave.x) * 15.0;
    o = vec4(GREEN * g + mix(GREEN, MINT, 0.5) * exp(-edge * edge * (edge > 0.0 ? 9.0 : 1.0)) * uWave.y, 0.0);
}`;

// ── Les traînées : de longs fils courbés par le tourbillon, bleus et gris avant l'anneau, verts et droits après
export const RIBBON_V = `${HEAD}${FLOW}
in vec2 aP; in vec4 aSeed; in vec2 aLane; uniform float uPx;
out vec3 vC; out float vY;
void main() {
    float head = mix(uSpan.x, uSpan.y, fract(aSeed.x + uTime * uSpeed)), rnd = fract(aSeed.w * 7.31);
    float s = head - (0.3 + 1.7 * aSeed.w * aSeed.w) * (1.0 + 0.8 * exp(-head * head * 0.25)) * (1.0 - aP.x);
    vec4 A = dodge(uSeen * vec4(route(s, aSeed, aLane), 1.0)), B = dodge(uSeen * vec4(route(s + 0.03, aSeed, aLane), 1.0));
    vec2 d = (B.xy / B.w - A.xy / A.w) * uRes, side = normalize(vec2(-d.y, d.x) + 1e-5);
    float px = uPx / A.w * (0.5 + 0.8 * rnd), tidy = smoothstep(-0.15, 0.15, s);
    A.xy += side * aP.y * max(px, 1.1) / uRes * 2.0 * A.w;
    vec3 dust = mix(vec3(0.42, 0.45, 0.5), BLUE, step(0.5, rnd)) * (0.2 + 0.3 * aSeed.w);
    vC = (mix(dust, GREEN * 0.55, tidy) * aP.x * aP.x + mix(BLUE * 0.45, MINT * 0.8, tidy) * pow(aP.x, 14.0) + MINT * exp(-s * s * 7.0) * 0.8 * aP.x) * ends(s) * hush(A) * min(px / 1.1, 1.0);
    vY = aP.y; gl_Position = A;
}`;
export const RIBBON_F = `${HEAD}
in vec3 vC; in float vY; out vec4 o;
void main() { o = vec4(vC * (1.0 - vY * vY), 0.0); }`;

// ── La poussière : des points qui scintillent dans le courant
export const DUST_V = `${HEAD}${FLOW}
in vec4 aSeed; in vec2 aLane; uniform float uPx; out vec3 vC;
void main() {
    float s = mix(uSpan.x, uSpan.y, fract(aSeed.x + uTime * uSpeed)), rnd = fract(aSeed.w * 9.17), tidy = smoothstep(-0.15, 0.15, s);
    vec4 A = dodge(uSeen * vec4(route(s, aSeed, aLane), 1.0));
    float px = uPx / A.w * (1.3 + 1.8 * rnd + 7.0 * pow(rnd, 22.0) * (1.0 - tidy));
    vC = (mix(mix(vec3(0.55), BLUE, step(0.4, rnd)) * 0.7, mix(GREEN, MINT, 0.4), tidy) + MINT * exp(-s * s * 9.0)) * (0.55 + 0.45 * sin(uTime * (1.0 + 3.0 * rnd) + aSeed.w * 40.0)) * ends(s) * hush(A) * min(px / 2.0, 1.0);
    gl_PointSize = max(px, 2.0); gl_Position = A;
}`;
export const DUST_F = `${HEAD}
in vec3 vC; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; o = vec4(vC * max(exp(-dot(q, q) * 3.2) - 0.045, 0.0), 0.0); }`;

// ── Les signes : ceux du code se retournent dans tous les sens. L'anneau n'en laisse sortir que des 0 et des 1, bien alignés.
export const DIGIT_V = `${HEAD}${FLOW}
in vec2 aP; in vec4 aSeed; in vec2 aLane; uniform float uCount, uSize;
out vec2 vUv; out vec3 vC;
void main() {
    float s = mix(uSpan.x, uSpan.y, fract(aSeed.x + uTime * uSpeed)), tidy = smoothstep(0.0, 1.5, s), rnd = fract(aSeed.w * 5.7);
    float turn = (1.0 - tidy) * (aSeed.w * 6.2832 + uTime * (rnd - 0.5) * 2.4), flip = mix(cos(uTime * (0.6 + rnd) + aSeed.w * 30.0), 1.0, tidy), c = cos(turn), t = sin(turn);
    vec4 w = uFlow * vec4(route(s, aSeed, aLane), 1.0);
    w.xy += mat2(c, t, -t, c) * (aP * vec2(flip, 1.0)) * uSize * mix(0.8 + 1.1 * rnd * rnd, 0.9, tidy);
    float n = s < 0.0 ? mod(floor(aSeed.w * 50.0) + floor(uTime * 1.5 + rnd * 9.0), uCount - 2.0) : uCount - 1.0 - step(0.5, rnd);
    vUv = vec2((n + aP.x * 0.5 + 0.5) / uCount, 0.5 - aP.y * 0.5);
    vC = (mix(mix(vec3(0.5), BLUE, step(0.45, rnd)) * 0.62, mix(GREEN, MINT, 0.25) * 0.8, smoothstep(-0.2, 0.2, s)) + MINT * exp(-s * s * 6.0) * 0.8) * ends(s);
    gl_Position = dodge(uPV * w); vC *= hush(gl_Position);
}`;
export const DIGIT_F = `${HEAD}
in vec2 vUv; in vec3 vC; uniform sampler2D uMap; out vec4 o;
void main() { o = vec4(vC * texture(uMap, vUv).a, 0.0); }`;

// ── Les étincelles : une gerbe à chaque ligne qui passe
export const SPARK_V = `${HEAD}
in vec2 aP; in vec4 aSeed; uniform mat4 uSeen; uniform float uBurst[3], uRadius, uPx; uniform vec2 uRes;
out vec3 vC; out float vY;
vec4 fly(float t) {
    float a = aSeed.x * 6.2831853 + t * 0.8, e = (1.0 - exp(-2.8 * t)) / 2.8;
    return uSeen * vec4((0.3 + 2.6 * aSeed.z) * e, (0.12 + (0.6 + 3.4 * aSeed.y * aSeed.y) * e) * uRadius * vec2(sin(a), cos(a)), 1.0);
}
void main() {
    float t = uBurst[gl_InstanceID % 3], life = 0.4 + 0.9 * aSeed.w, q = t / life;
    if (q <= 0.0 || q >= 1.0) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); return; }
    vec4 A = fly(t), B = fly(max(t - 0.05, 0.0));
    vec2 d = (A.xy / A.w - B.xy / B.w) * uRes, side = normalize(vec2(-d.y, d.x) + 1e-5);
    vec4 p = mix(B, A, aP.x);
    p.xy += side * aP.y * max(uPx / A.w * 0.9, 1.1) / uRes * 2.0 * p.w;
    vC = mix(vec3(0.7, 0.86, 1.2), mix(MINT, GREEN, q), smoothstep(0.0, 0.25, q)) * (1.0 - q) * (1.0 - q) * 1.5 * aP.x; vY = aP.y;
    gl_Position = p;
}`;

// ── L'appareil, une fenêtre de navigateur ou un téléphone : métal sombre, et sur son verre le plan de l'application.
// Le plan est tiré de la vraie capture : ses contours, en traits de lumière.
export const DEVICE_V = `${HEAD}
in vec2 aCorner; in vec2 aDir; in vec2 aRow; uniform mat4 uPV, uM; uniform vec4 uBody;     // demi-tailles, arrondi
out vec2 vQ; out vec3 vN; out vec3 vP; out float vFront;
const float BEVEL = 0.022;
void main() {
    vec3 p = vec3(aCorner * (uBody.xy - uBody.w) + aDir * (uBody.w - BEVEL * aRow.x), aRow.y * (uBody.z - BEVEL * (1.0 - aRow.x)));
    vec4 w = uM * vec4(p, 1.0);
    vQ = p.xy; vP = w.xyz; vFront = aRow.x * aRow.y;
    vN = mat3(uM) * vec3(aDir * (1.0 - aRow.x), aRow.y * aRow.x + 1e-4);
    gl_Position = uPV * w;
}`;
export const DEVICE_F = `${HEAD}${METAL}
in vec2 vQ; in vec3 vN; in vec3 vP; in float vFront;
uniform sampler2D uMap; uniform vec3 uGlass; uniform float uScan, uDrawn, uBeat, uPower; out vec4 o;
float grey(vec2 uv) { return dot(texture(uMap, uv, 0.4).rgb, vec3(0.3, 0.59, 0.11)); }
void main() {
    vec2 uv = vec2(vQ.x, -vQ.y) / uGlass.xy * 0.5 + 0.5, px = fwidth(uv), rule = uv * vec2(uGlass.x / uGlass.y * 8.0, 8.0), thin = fwidth(rule);
    float e = abs(grey(uv + vec2(px.x, 0.0)) - grey(uv - vec2(px.x, 0.0))) + abs(grey(uv + vec2(0.0, px.y)) - grey(uv - vec2(0.0, px.y)));
    vec2 k = abs(vQ) - uGlass.xy + uGlass.z, near = smoothstep(0.5 - thin * 1.3, vec2(0.5), abs(fract(rule) - 0.5));
    float out_ = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - uGlass.z, inside = smoothstep(0.004, -0.004, out_) * step(0.5, vFront);
    vec3 N = normalize(vN), V = normalize(-vP);
    vec3 body = metal(N, V, vec3(0.045, 0.054, 0.052)) + GREEN * exp(-abs(out_ - 0.006) * 120.0) * step(0.5, vFront) * (0.55 + 1.7 * uBeat);
    float d = uv.y - uScan, run = step(-0.1, uScan) * step(uScan, 1.1), seen = smoothstep(uDrawn * 1.3, uDrawn * 1.3 - 0.3, uv.x);
    vec3 glass = vec3(0.005, 0.016, 0.014) + studio(reflect(-V, N)) * 0.05 + GREEN * (0.07 * max(near.x, near.y) + (0.72 + uBeat * 0.6) * smoothstep(0.05, 0.42, e) * seen);
    glass += (MINT * 2.8 * exp(-abs(d) * 80.0) + GREEN * 0.45 * exp(-max(d, 0.0) * 8.0)) * run;
    o = vec4(mix(body, glass, inside), 1.0) * uPower;
}`;

// ── L'application elle-même : dessinée en dernier, par-dessus la finition, avec les couleurs exactes de la capture
export const PICTURE_V = `${HEAD}
in vec2 aP; uniform mat4 uPV, uM; uniform vec3 uShape; uniform float uFront; out vec2 vUv; out vec2 vQ;
void main() { vQ = aP * uShape.xy; vUv = vec2(aP.x, -aP.y) * 0.5 + 0.5; gl_Position = uPV * uM * vec4(vQ, uFront, 1.0); }`;
export const PICTURE_F = `${HEAD}
in vec2 vUv; in vec2 vQ; uniform sampler2D uMap; uniform vec3 uShape; uniform float uScan, uFade; out vec4 o;
void main() {
    vec2 q = abs(vQ) - uShape.xy + uShape.z;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uShape.z, back = uScan - vUv.y;
    float a = clamp(0.5 - sd / fwidth(sd), 0.0, 1.0) * smoothstep(0.0, 0.004, back) * uFade;
    // Juste derrière la lumière qui balaie l'écran, l'image est encore éblouie
    o = vec4(texture(uMap, vUv, -0.5).rgb + MINT * 0.8 * exp(-back * 22.0) * smoothstep(1.18, 1.0, uScan), 1.0) * a;
}`;

// ── Finition ──────────────────────────────────────────────────────────────────

export const FULL_V = `${HEAD}
out vec2 vUv;
void main() { vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }`;
// Ce qui brille, quatre fois plus petit
export const BRIGHT_F = `${HEAD}
in vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep; out vec4 o;
void main() {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 4; i++) {
        vec3 t = clamp(texture(uMap, vUv + vec2(i & 1, i >> 1) * uStep * 2.0 - uStep).rgb, 0.0, 64.0);
        float peak = max(t.r, max(t.g, t.b));
        c += t * smoothstep(0.4, 1.7, peak) / (1.0 + peak * 0.25);
    }
    o = vec4(c * 0.25, 1.0);
}`;
export const DOWN_F = `${HEAD}
in vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep; out vec4 o;
void main() {
    o = (texture(uMap, vUv) * 4.0 + texture(uMap, vUv - uStep) + texture(uMap, vUv + uStep) + texture(uMap, vUv + vec2(uStep.x, -uStep.y)) + texture(uMap, vUv - vec2(uStep.x, -uStep.y))) / 8.0;
}`;
export const UP_F = `${HEAD}
in vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep; uniform float uPower; out vec4 o;
void main() {
    vec2 h = uStep * 0.5;
    vec4 c = texture(uMap, vUv + vec2(-h.x * 2.0, 0.0)) + texture(uMap, vUv + vec2(h.x * 2.0, 0.0)) + texture(uMap, vUv + vec2(0.0, h.y * 2.0)) + texture(uMap, vUv - vec2(0.0, h.y * 2.0));
    c += (texture(uMap, vUv + h) + texture(uMap, vUv - h) + texture(uMap, vUv + vec2(h.x, -h.y)) + texture(uMap, vUv - vec2(h.x, -h.y))) * 2.0;
    o = c / 12.0 * uPower;
}`;
// Des rayons partent de l'anneau
export const RAYS_F = `${HEAD}${HASH}
in vec2 vUv; uniform sampler2D uMap; uniform vec2 uAt; uniform int uSteps; out vec4 o;
void main() {
    vec3 c = vec3(0.0); float k = 1.0, sum = 0.0, from = hash(gl_FragCoord.xy);
    for (int i = 0; i < uSteps; i++) { c += textureLod(uMap, mix(vUv, uAt, (float(i) + from) / float(uSteps) * 0.72), 0.0).rgb * k; sum += k; k *= 0.92; }
    o = vec4(c / sum, 1.0);
}`;
export const FINAL_F = `${HEAD}${HASH}
in vec2 vUv; uniform sampler2D uScene, uGlow, uRays; uniform vec2 uAt, uShock; uniform float uAspect, uFade; out vec4 o;
void main() {
    // L'onde de choc tord un instant ce qu'elle traverse
    vec2 d = (vUv - uAt) * vec2(uAspect, 1.0); float r = length(d);
    vec2 uv = vUv - d / max(r, 1e-4) / vec2(uAspect, 1.0) * exp(-pow((r - uShock.x) * 15.0, 2.0)) * uShock.y * 0.011;
    vec3 c = texture(uScene, uv).rgb + texture(uGlow, uv).rgb * 0.85 + texture(uRays, uv).rgb * 0.45;
    // Les fortes lumières blanchissent en douceur au lieu de saturer
    float peak = max(c.r, max(c.g, c.b));
    c = mix(c, vec3(peak), 0.5 * smoothstep(0.85, 3.2, peak));
    c = mix(c, 0.7 + 0.3 * (1.0 - exp(-(c - 0.7) / 0.3)), step(0.7, c));
    c += (hash(gl_FragCoord.xy + 7.0) - 0.5) / 255.0 * smoothstep(0.0, 0.03, peak - PAGE.r);
    o = vec4(mix(PAGE, c, uFade * smoothstep(0.0, 0.07, vUv.y) * smoothstep(1.0, 0.93, vUv.y)), 1.0);
}`;
