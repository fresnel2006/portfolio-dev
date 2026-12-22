// Shaders du badge. Les reflets viennent d'un petit studio photo virtuel
// (trois boîtes à lumière) calculé directement, sans image à charger.

export const DEPTH = 1400; // distance de la caméra au plan de la page

export const MAT = { metal: 0, strap: 1, card: 2, edge: 3, glow: 4 };

export const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUv;
uniform mat4 uModel;
uniform vec2 uCenter, uRes;
out vec3 vPos, vNormal;
out vec2 vUv;
void main() {
    vec4 p = uModel * vec4(aPos, 1.);
    vPos = p.xyz;
    vNormal = mat3(uModel) * aNormal;
    vUv = aUv;
    // Caméra face au badge : 1 unité = 1 pixel CSS dans le plan de la page
    float w = 1. - p.z / ${DEPTH}.;
    vec2 s = p.xy - uCenter + uCenter * w;
    gl_Position = vec4(s.x / uRes.x * 2. - w, s.y / uRes.y * 2. + w, -p.z / 1700., w);
}`;

export const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos, vNormal;
in vec2 vUv;
out vec4 color;
uniform int uMat;
uniform vec2 uCenter, uSize, uSlot;
uniform vec3 uShape;
uniform float uReveal, uFace, uGlow;
uniform sampler2D uTex, uTex2;

float softbox(vec3 r, vec3 l, vec2 s, float rough) {
    float z = dot(r, l);
    if (z <= 0.) return 0.;
    vec3 x = normalize(cross(vec3(0., 1., 0.), l)), y = cross(l, x);
    float e = .05 + rough;
    vec2 m = 1. - smoothstep(s - e, s + e, abs(vec2(dot(r, x), dot(r, y)) / z));
    return m.x * m.y;
}
vec3 studio(vec3 r, float rough) {
    float up = r.y * .5 + .5;
    vec3 c = mix(vec3(.01, .014, .013), vec3(.09, .11, .105), up * up);
    c += softbox(r, normalize(vec3(-.62, .55, .56)), vec2(.4, .62), rough) * vec3(1., .99, .96) * 1.9;
    c += softbox(r, normalize(vec3(.9, .1, .42)), vec2(.13, 1.), rough) * vec3(.4, 1., .78) * 1.2;
    c += softbox(r, normalize(vec3(.1, .8, -.6)), vec2(.9, .25), rough) * vec3(.8, .95, .9) * 1.1;
    return c;
}
float box(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}
float line(float d, float w) { return 1. - smoothstep(0., w, abs(d)); }
vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
vec3 toScreen(vec3 c) { return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }

void main() {
    if (uMat == ${MAT.glow}) {
        // Halo vert et ombre, uShape : demi-largeur, demi-hauteur, rayon
        vec2 p = (vUv - .5) * uSize;
        float d = box(p, uShape.xy, uShape.z);
        float g = exp(-max(d, 0.) / 42.) * .15 * uGlow;
        float s = exp(-max(box(p + vec2(0., 26.), uShape.xy, uShape.z), 0.) / 20.) * .6;
        color = vec4(vec3(.063, .725, .506) * g, max(g, s)) * (1. - smoothstep(90., 150., d));
        return;
    }

    vec3 n = normalize(vNormal);
    vec3 v = normalize(vec3(uCenter, 800.) - vPos);
    vec3 key = vec3(-.35, .42, .84);

    if (uMat == ${MAT.metal}) {
        vec3 r = reflect(-v, n);
        vec3 base = mix(vec3(.62, .65, .64), vec3(1.), pow(1. - max(dot(n, v), 0.), 5.));
        // L'horizon sombre donne le contraste du métal poli
        vec3 e = studio(r, .16) * 1.25 + .16 * smoothstep(-.15, .5, r.y) + .05;
        e += .30 * pow(max(dot(n, key), 0.), 2.);
        color = vec4(toScreen(e * base), 1.);
        return;
    }
    if (uMat == ${MAT.strap}) {
        vec3 tex = toLinear(texture(uTex, vUv).rgb);
        float across = vUv.x * 2. - 1.;
        float weave = .88 + .12 * sin(vUv.y * 620.) * sin(vUv.x * 62.);
        float light = .3 + .9 * max(dot(n, key), 0.);
        vec3 c = tex * light * weave * (1. - .35 * pow(abs(across), 6.));
        c += pow(1. - abs(dot(n, v)), 3.) * .10 * vec3(.5, .8, .7);
        c += studio(reflect(-v, n), .8) * .018;
        color = vec4(toScreen(c), 1.);
        return;
    }
    if (uMat == ${MAT.edge}) {
        color = vec4(toScreen(vec3(.045, .06, .055) + studio(reflect(-v, n), .12) * .45), 1.);
        return;
    }

    // Carte plastifiée, uShape : bord transparent, rayon extérieur, échelle
    vec2 p = (vUv - .5) * uSize;
    float d = box(p, uSize * .5, uShape.y);
    float hole = box(p - vec2(0., uSlot.y), vec2(uSlot.x, 7. * uShape.z), 7. * uShape.z);
    float a = 1. - smoothstep(-.9, .1, max(d, -hole));
    if (a < .01) discard;

    // Le plastique n'est jamais parfaitement plat
    vec3 bump = vec3(sin(p.x * .013 + p.y * .021) + sin(p.y * .034 - p.x * .008), cos(p.y * .017 + p.x * .011), 0.);
    vec3 gn = normalize(n + bump * .014);
    float f = .034 + .966 * pow(1. - max(dot(gn, v), 0.), 5.);
    vec3 gloss = studio(reflect(-v, gn), .10) * f;

    float inside = d + uShape.x;
    float print = 1. - smoothstep(-.7, .3, inside);
    vec2 uv = p / (uSize - 2. * uShape.x) + .5;
    if (uFace < 0.) uv.x = 1. - uv.x;
    vec3 art = texture(uTex, uv).rgb;
    if (uFace > 0.) art = mix(art, texture(uTex2, uv).rgb, uReveal);
    float light = .34 + .66 * clamp(dot(n, key) / key.z, 0., 1.2);
    // Ombre du mousqueton autour de la fente
    float shade = 1. - .5 * exp(-max(hole, 0.) / (9. * uShape.z));
    vec3 body = toLinear(art) * light * shade + line(inside, 1.4) * .02;

    // Bord en plastique transparent, dont l'arête accroche la lumière
    float ridge = line(d + 1.6, 2.2) * .55 + line(inside, 1.4) * .22;
    vec3 rim = vec3(.018, .03, .026) + ridge * vec3(.16, .24, .21) * (.5 + light * .5);
    vec3 c = mix(rim, body, print) + line(hole - 1.4, 1.8) * vec3(.10, .15, .13) + gloss;
    color = vec4(toScreen(c), 1.) * a * mix(.82, 1., print);
}`;
