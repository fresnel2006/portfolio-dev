// Matières de la visite : le tourbillon, les captures, les particules qu'elles laissent, les icônes et les chiffres.
// La caméra ne bouge pas : elle est au centre du tourbillon, c'est lui qui défile. La profondeur est comptée devant elle.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;
const HASH = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// Ordre de départ de chaque point d'une capture : les bords d'abord, le centre à la fin
float peel(vec2 uv) {
    vec2 q = (uv * 2.0 - 1.0) * vec2(1.0, 0.72);
    float r = length(q) / 1.24, a = atan(q.y, q.x);
    return 0.5 * clamp(0.96 - r + 0.14 * sin(a * 3.0 + r * 9.0) + 0.1 * (hash(uv * 311.0) - 0.5), 0.0, 1.0);
}
`;
// Le tunnel serpente avec la distance. À l'arrêt, ce qui vole baisse d'un ton derrière le texte et ne passe pas devant la capture.
const TUNNEL = `
uniform vec2 uBend; uniform vec4 uQuiet, uStill; uniform float uTravel, uSpin, uCalm, uFar;
const float RANGE = 40.0, BEHIND = 1.0, TWIST = 0.27;
vec2 axis(float depth) { float q = max(depth - uFar, 0.0); return uBend * q * q * 0.004; }
float hush(vec2 p) {
    vec2 q = smoothstep(uQuiet.zw + vec2(0.2, 0.26), uQuiet.zw * 0.85, abs(p - uQuiet.xy));
    vec2 s = smoothstep(uStill.zw + 0.05, uStill.zw, abs(p - uStill.xy));
    return (1.0 - 0.86 * uCalm * q.x * q.y) * (1.0 - uCalm * s.x * s.y);
}
`;

// ── Lueur au fond du tourbillon (le fond lui-même est celui de la page)
export const GLOW_V = `${HEAD}
in vec2 aQ; out vec2 vQ;
void main() { vQ = aQ; gl_Position = vec4(aQ, 0.9999, 1.0); }`;
export const GLOW_F = `${HEAD}
in vec2 vQ; uniform vec3 uLight; uniform vec2 uEye; uniform float uAspect, uFade;
out vec4 o;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }
void main() {
    vec2 d = (vQ - uEye) * vec2(uAspect, 1.0) * (uAspect < 1.0 ? 1.6 : 1.0);
    float r = dot(d, d), g = 0.17 * exp(-r * 3.2) + 0.1 * exp(-r * 0.55);
    o = vec4(max(uLight * g * uFade + grain(gl_FragCoord.xy) / 200.0, 0.0), 0.0);
}`;

// ── Tourbillon : chaque particule est une petite traînée, étirée par la vitesse
export const SWIRL_V = `${HEAD}${TUNNEL}
in vec2 aQ; in vec4 aS;
uniform mat4 uPV; uniform vec2 uRes; uniform float uRush, uPx;
out vec2 vC; flat out float vLen; flat out float vA; flat out float vHot; flat out float vTint;
const float ARMS = 5.0;
vec3 place(float depth, float turn) {
    float arm = floor(aS.y * ARMS), f = fract(aS.y * ARMS) - 0.5, core = step(0.84, aS.z);
    // Les points se serrent autour des bras de la spirale
    float a = (arm + f * f * f * mix(4.0, 2.6, core) + (aS.w - 0.5) * 0.1) / ARMS * 6.2831853;
    float r = mix(2.5 + 4.6 * aS.w * aS.w, 0.25 + 1.7 * aS.w, core);
    r += 0.26 * sin(depth * 0.7 + arm * 2.1) + 0.1 * sin(depth * 2.3 + aS.w * 9.0);
    a += depth * TWIST + uSpin * (1.0 + 0.4 * core) - turn;
    return vec3(axis(depth) + r * vec2(cos(a), sin(a)), -depth);
}
void main() {
    float depth = mod(aS.x * RANGE - uTravel * (1.0 + 0.3 * fract(aS.z * 5.3)), RANGE) - BEHIND, core = step(0.84, aS.z);
    vec4 A = uPV * vec4(place(depth, 0.0), 1.0);
    vec4 B = uPV * vec4(place(depth + uRush * (0.7 + aS.w), 0.02 + 0.05 * fract(aS.w * 31.0) + 0.09 * abs(uRush)), 1.0);
    vA = smoothstep(0.25, 1.2, A.w) * (1.0 - smoothstep(22.0, 38.0, depth)) * mix(1.0, smoothstep(8.0, 14.0, depth), core);
    if (A.w < 0.25 || B.w < 0.25 || vA < 0.01) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); return; }
    vec2 na = A.xy / A.w, a = na * 0.5 * uRes, b = B.xy / B.w * 0.5 * uRes, d = b - a;
    float len = min(length(d), 0.26 * uRes.y);
    vec2 dir = length(d) > 0.01 ? normalize(d) : vec2(1.0, 0.0);
    // Très près de l'oeil, la particule est grande et floue comme en photo
    float big = pow(fract(aS.w * 7.13), 10.0), near = 1.0 - smoothstep(0.7, 2.4, A.w);
    float r = clamp(uPx * (0.7 + 1.5 * big) * (1.0 + 1.6 * near) / A.w, 0.0009 * uRes.y, 0.013 * uRes.y);
    vec2 px = (aQ.x < 0.0 ? a - dir * r * 1.6 : a + dir * (len + r * 1.6)) + vec2(-dir.y, dir.x) * aQ.y * r * 1.6;
    vC = vec2(aQ.x < 0.0 ? -1.6 : len / r + 1.6, aQ.y * 1.6);
    vLen = len / r;
    vA *= hush(na) * (1.0 - 0.72 * near);
    vA *= (0.35 + 0.65 * (0.5 + 0.5 * sin(depth * 0.8 + floor(aS.y * ARMS) * 1.9 + uTravel * 0.8))) / (1.0 + vLen * 0.035);
    vHot = pow(fract(aS.x * 97.0), 6.0);
    vTint = step(0.78, fract(aS.x * 53.0));
    gl_Position = vec4(px / (0.5 * uRes), A.z / A.w, 1.0);
}`;
export const SWIRL_F = `${HEAD}
in vec2 vC; flat in float vLen; flat in float vA; flat in float vHot; flat in float vTint;
uniform vec3 uLight, uTint; uniform float uFade;
out vec4 o;
void main() {
    float x = vC.x - clamp(vC.x, 0.0, vLen), d = x * x + vC.y * vC.y;
    float i = max(exp(-d * 2.4) - 0.02, 0.0) * (1.0 - 0.8 * clamp(vC.x / max(vLen, 0.001), 0.0, 1.0));
    o = vec4(mix(mix(uLight, uTint, vTint), vec3(0.9, 1.0, 0.96), 0.08 + 0.85 * vHot) * i * vA * uFade, 0.0);
}`;

// ── Traits de lumière qui s'enroulent le long du tourbillon, parcourus par des impulsions
export const RIBBON_V = `${HEAD}${TUNNEL}
uniform mat4 uPV; uniform vec2 uRes; uniform float uTime, uSteps, uPx, uRush;
out float vS; flat out float vK; out float vA;
vec4 at(float depth, float k) {
    float a = k * 2.399 + depth * TWIST + uSpin * 1.15, r = 2.3 + 0.9 * fract(k * 0.618) + 0.35 * sin(depth * 0.35 + k * 2.0);
    return uPV * vec4(axis(depth) + r * vec2(cos(a), sin(a)), -depth, 1.0);
}
void main() {
    float k = float(gl_InstanceID), f = float(gl_VertexID / 2) / uSteps, depth = 0.6 + f * f * 34.0;
    vec4 A = at(depth, k), B = at(depth + 0.12, k);
    vec2 na = A.xy / A.w, d = (B.xy / B.w - na) * uRes, n = normalize(vec2(-d.y, d.x) + 1e-6);
    vS = float(gl_VertexID % 2) * 2.0 - 1.0; vK = k;
    float w = clamp(uPx * 1.5 / A.w, 1.1, 0.008 * uRes.y);
    // L'impulsion est plus vive en tête et s'étire derrière elle
    float p = fract((depth + uTravel) * 0.055 + uTime * 0.09 + k * 0.37);
    vA = (0.05 + pow(p, 5.0) * smoothstep(1.0, 0.985, p) * (0.8 + 0.6 * abs(uRush))) * smoothstep(1.8, 5.0, depth) * (1.0 - smoothstep(20.0, 33.0, depth)) * hush(na);
    gl_Position = vec4(na + n * vS * w / uRes * 2.0, A.z / A.w, 1.0);
}`;
export const RIBBON_F = `${HEAD}
in float vS; flat in float vK; in float vA; uniform vec3 uLight; uniform float uFade; out vec4 o;
void main() { o = vec4(mix(uLight, vec3(0.85, 1.0, 0.94), 0.55 * vA) * exp(-vS * vS * 3.5) * vA * uFade, 0.0); }`;

// ── La donnée brute : des chiffres emportés par le tourbillon, qui se retournent en volant
export const SIGN_V = `${HEAD}${TUNNEL}
in vec2 aQ; in vec4 aS;
uniform mat4 uPV; uniform float uTime, uCount;
out vec2 vUv; flat out float vA; flat out float vHot;
void main() {
    float depth = mod(aS.x * RANGE - uTravel, RANGE) - BEHIND, a = aS.y * 6.2831853 + depth * TWIST + uSpin * 1.1;
    vec3 c = vec3(axis(depth) + (2.0 + 2.6 * aS.w) * vec2(cos(a), sin(a)), -depth);
    float turn = uTime * (0.5 + aS.z) * (aS.z > 0.5 ? 1.0 : -1.0) + aS.w * 40.0, tilt = (aS.z - 0.5) * 1.4 + 0.2 * sin(uTime * 0.7 + aS.x * 50.0);
    vec2 q = aQ * vec2(cos(turn), 1.0);
    q = vec2(q.x * cos(tilt) - q.y * sin(tilt), q.x * sin(tilt) + q.y * cos(tilt)) * (0.075 + 0.13 * pow(fract(aS.w * 17.3), 2.0));
    vec4 C = uPV * vec4(c, 1.0);
    vA = smoothstep(0.6, 2.2, C.w) * (1.0 - smoothstep(15.0, 27.0, depth)) * (0.35 + 0.65 * abs(cos(turn))) * hush(C.xy / max(C.w, 0.01));
    vUv = vec2((floor(fract(aS.z * 91.7) * uCount) + aQ.x * 0.5 + 0.5) / uCount, 0.5 - aQ.y * 0.5);
    vHot = pow(fract(aS.y * 57.0), 3.0);
    gl_Position = vA < 0.01 ? vec4(3.0, 3.0, 0.0, 1.0) : uPV * vec4(c + vec3(q, 0.0), 1.0);
}`;
export const SIGN_F = `${HEAD}
in vec2 vUv; flat in float vA; flat in float vHot; uniform sampler2D uMap; uniform vec3 uLight; uniform float uFade; out vec4 o;
void main() { o = vec4(mix(uLight, vec3(1.0), 0.2 + 0.7 * vHot) * texture(uMap, vUv).a * vA * uFade * 0.85, 0.0); }`;

// ── Capture : une plaque fine, l'image devant et la tranche éclairée.
// À l'arrêt, la vraie image de la page vient se poser dessus, parfaitement nette.
export const SCREEN_V = `${HEAD}
in vec2 aQ;
uniform mat4 uPV, uM; uniform vec2 uHalf; uniform float uHalo, uLayers;
out vec2 vUv; out vec2 vP; flat out float vBack;
void main() {
    vBack = uLayers - 1.0 - float(gl_InstanceID);
    vP = aQ * (uHalf + uHalo); vUv = vec2(aQ.x, -aQ.y) * 0.5 + 0.5;
    gl_Position = uPV * uM * vec4(vP, uHalo > 0.0 ? -0.07 : -0.008 * vBack, 1.0);
}`;
export const SCREEN_F = `${HEAD}${HASH}
in vec2 vUv; in vec2 vP; flat in float vBack;
uniform sampler2D uMap; uniform vec2 uGrid, uHalf; uniform vec3 uLight;
uniform float uPhase, uFade, uHalo, uDim;
out vec4 o;
void main() {
    if (uHalo > 0.0) {
        float d = length(max(abs(vP) - uHalf, 0.0));
        o = vec4(uLight * 0.17 * max(exp(-d * 5.0) - 0.01, 0.0) * (1.0 - smoothstep(0.0, 0.4, uPhase)) * uFade * uDim, 0.0);
        return;
    }
    float a = uFade;
    if (uPhase > 0.0) {
        float wait = peel((floor(vUv * uGrid) + 0.5) / uGrid);
        a *= 1.0 - smoothstep(wait, wait + 0.05, uPhase);
        if (a < 0.02) discard;
    }
    // Bords adoucis ici plutôt que par la carte graphique : bien plus léger
    vec2 b = (uHalf - abs(vP)) / max(fwidth(vP), vec2(1e-5)) + 0.5;
    a *= clamp(min(b.x, b.y), 0.0, 1.0);
    if (vBack > 0.5) { o = vec4(uLight * (0.5 - 0.06 * vBack) * uDim, 1.0) * a; return; }
    o = vec4(texture(uMap, vUv, -0.45).rgb * uDim, 1.0) * a;
}`;

// ── Les particules d'une capture qui s'en va : chacune emporte un morceau de l'image dans le tourbillon
export const PIXEL_V = `${HEAD}${HASH}
uniform mat4 uPV, uM; uniform vec2 uHalf, uGrid; uniform sampler2D uMap; uniform vec3 uLight;
uniform float uPhase, uPx;
out vec4 vC;
void main() {
    vec2 cell = vec2(gl_VertexID % int(uGrid.x), gl_VertexID / int(uGrid.x)), uv = (cell + 0.5) / uGrid;
    float k = clamp((uPhase - peel(uv)) / 0.5, 0.0, 1.0);
    float h1 = hash(cell + 3.1), h2 = hash(cell + 17.7), h3 = hash(cell + 41.3);
    float a = smoothstep(0.0, 0.05, k) * (1.0 - smoothstep(0.5, 1.0, k));
    if (a < 0.01) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); gl_PointSize = 0.0; vC = vec4(0.0); return; }
    vec3 p = (uM * vec4(vec2(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0) * uHalf, 0.0, 1.0)).xyz;
    float e = k * k * (3.0 - 2.0 * k);
    // On tourne autour du centre du tourbillon en s'en éloignant
    float r = mix(length(p.xy), 2.3 + 2.8 * h1 * h1, e), t = atan(p.y, p.x) + e * (1.1 + 1.5 * h2);
    vec4 c = uPV * vec4(r * cos(t), r * sin(t), p.z - e * (3.4 * h3 - 0.6), 1.0);
    vec3 color = textureLod(uMap, uv, 2.0).rgb;
    float lum = dot(color, vec3(0.3, 0.6, 0.1));
    color = mix(color * (1.3 - 0.75 * lum), uLight * (0.35 + 0.65 * h3), e * 0.8);
    vC = vec4(color, a * smoothstep(0.25, 1.1, c.w));
    gl_Position = c.w > 0.25 ? c : vec4(3.0, 3.0, 0.0, 1.0);
    gl_PointSize = clamp(uPx * mix(1.2, 0.4 + 0.8 * h2 * h2, e) / c.w, 1.0, 16.0);
}`;
export const PIXEL_F = `${HEAD}
in vec4 vC; uniform float uFade; out vec4 o;
void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    o = vec4(vC.rgb * vC.a * (1.0 - smoothstep(0.35, 1.0, dot(q, q))) * uFade, 0.0);
}`;

// ── Icône devenue volume, dans une matière brillante de la couleur du dashboard
export const SOLID_V = `${HEAD}
in vec3 aP; in vec3 aN; in vec2 aUv;
uniform mat4 uPV, uM; uniform float uBack;
out vec2 vUv; out vec3 vN; out vec3 vP;
void main() {
    vec4 w = uM * vec4(aP.xy, aP.z * uBack, 1.0);
    vP = w.xyz; vN = mat3(uM) * vec3(aN.xy, aN.z * uBack); vUv = aUv;
    gl_Position = uPV * w;
}`;
export const SOLID_F = `${HEAD}
in vec2 vUv; in vec3 vN; in vec3 vP;
uniform sampler2D uMap; uniform vec3 uLight; uniform float uPower;
out vec4 o;
void main() {
    vec4 t = texture(uMap, vUv, -0.5);
    if (t.a < 0.06) discard;
    vec3 N = normalize(vN), V = normalize(-vP), K = normalize(vec3(-0.35, 0.75, 0.75));
    float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.5), d = max(dot(N, K), 0.0), low = max(dot(N, vec3(0.5, -0.7, 0.4)), 0.0);
    vec3 c = uLight * (0.2 + 0.85 * d + 0.18 * low) + mix(uLight, vec3(1.0), 0.6) * rim * 0.55 + pow(max(dot(N, normalize(V + K)), 0.0), 26.0) * 0.6;
    o = vec4(min(c, 1.0) * t.a, t.a) * uPower;
}`;

// ── Chiffres en relief : des tranches empilées, la dernière est la face avant
export const TEXT_V = `${HEAD}
in vec2 aQ;
uniform mat4 uPV; uniform vec3 uAt; uniform vec2 uHalf; uniform float uDepth, uLayers;
out vec2 vUv; flat out float vK;
void main() {
    vK = float(gl_InstanceID) / (uLayers - 1.0);
    vUv = vec2(aQ.x, -aQ.y) * 0.5 + 0.5;
    gl_Position = uPV * vec4(uAt + vec3(aQ * uHalf, uDepth * (vK - 1.0)), 1.0);
}`;
export const TEXT_F = `${HEAD}
in vec2 vUv; flat in float vK;
uniform sampler2D uMap; uniform vec3 uLight; uniform float uPower;
out vec4 o;
void main() {
    vec2 t = texture(uMap, vUv).rg;
    float w = max(fwidth(t.r) * 0.75, 0.02), a = smoothstep(0.5 - w, 0.5 + w, t.r);
    if (a < 0.02) discard;
    vec2 px = 5.0 / vec2(textureSize(uMap, 0));
    vec2 n = -vec2(texture(uMap, vUv + vec2(px.x, 0)).g - texture(uMap, vUv - vec2(px.x, 0)).g,
                   texture(uMap, vUv - vec2(0, px.y)).g - texture(uMap, vUv + vec2(0, px.y)).g);
    n /= max(length(n), 0.001);
    vec3 side = (uLight * (0.58 + 0.3 * n.x + 0.3 * n.y) + 0.03) * (0.3 + 0.7 * vK);
    o = vec4(mix(side, vec3(0.97), step(0.999, vK)) * a, a) * uPower;
}`;
