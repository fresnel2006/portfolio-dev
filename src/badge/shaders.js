// Shaders du badge. Les reflets viennent d'un petit studio photo virtuel (trois boîtes à lumière)
// calculé directement, sans image à charger. La carte est un bloc de verre : au fond, une lentille
// de phare taillée en anneaux et la lampe derrière elle, puis le portrait, puis les textes en surface.

export const DEPTH = 1400; // distance de la caméra au plan de la page

// Une matière par programme : ils sont courts et se préparent en même temps, le badge arrive bien plus vite
const LOOK = { metal: 0, strap: 1, edge: 2, glow: 3, front: 4, back: 5 };
export const LOOKS = Object.keys(LOOK);

export const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUv;
uniform mat4 uModel;
uniform vec2 uCenter, uRes;
uniform float uLeft;
out vec3 vPos, vNormal;
out vec2 vUv;
void main() {
    vec4 p = uModel * vec4(aPos, 1.);
    vPos = p.xyz;
    vNormal = mat3(uModel) * aNormal;
    vUv = aUv;
    // Caméra face au badge : 1 unité = 1 pixel CSS dans le plan de la page. uLeft : où commence le canvas.
    float w = 1. - p.z / ${DEPTH}.;
    vec2 s = p.xy - uCenter + (uCenter - vec2(uLeft, 0.)) * w;
    gl_Position = vec4(s.x / uRes.x * 2. - w, s.y / uRes.y * 2. + w, -p.z / 1700., w);
}`;

export const fragment = (look) => `#version 300 es
precision highp float;
#define LOOK ${LOOK[look]}
in vec3 vPos, vNormal;
in vec2 vUv;
out vec4 color;
uniform mat4 uModel;
uniform vec2 uCenter, uSize, uSlot;
uniform vec2 uLamp, uSway, uTouch;      // la lampe et la souris, en points sur la carte ; glissement des reflets
uniform vec3 uShape, uFoil;             // bord, rayon, échelle ; coin et hauteur du logo holographique
uniform float uReveal, uGlow, uTime;
uniform sampler2D uTex, uTex2;
const vec3 TINT = vec3(.004, .49, .23);

float softbox(vec3 r, vec3 l, vec2 s, float rough) {
    float z = dot(r, l);
    if (z <= 0.) return 0.;
    vec3 x = normalize(cross(vec3(0., 1., 0.), l)), y = cross(l, x);
    float e = .05 + rough;
    vec2 m = 1. - smoothstep(s - e, s + e, abs(vec2(dot(r, x), dot(r, y)) / z));
    return m.x * m.y;
}
vec3 studio(vec3 r, float rough) {
    r = normalize(r + vec3(uSway * .5, 0.));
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
// La direction qui sort de la carte, au plus court
vec2 outward(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    vec2 g = q.x > 0. && q.y > 0. ? normalize(q) : q.x > q.y ? vec2(1., 0.) : vec2(0., 1.);
    return g * sign(p);
}
float line(float d, float w) { return 1. - smoothstep(0., w, abs(d)); }
vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
vec3 toScreen(vec3 c) { return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }

// La lentille : chaque anneau de verre montre à sa façon la lampe qui est derrière.
// white : 1, la lampe éblouit. Derrière le portrait elle reste verte et douce.
float behind(vec2 h) {
    float r = dot(h, h) / (10800. * uShape.z * uShape.z);
    return 1.9 * exp(-r * 6.) + .5 / (1. + r * 2.4) + .24 / (1. + r * .45);
}
vec3 lens(vec2 h, vec2 axis, float white) {
    float s = uShape.z;
    vec2 q = h - axis, at = h - uLamp;
    float r = length(q), g = r / (15. * s), w = fwidth(g), saw = (fract(g) - .5) * smoothstep(.7, .25, w);
    vec2 e = q / max(r, 1.) * saw * s;
    vec3 seen = vec3(behind(at - e * 150.), behind(at - e * 174.), behind(at - e * 204.));
    float seam = smoothstep(.5, .5 - max(w * 1.6, .1), abs(saw));
    vec3 c = mix(TINT, vec3(1.), clamp(seen.g * .42 - .14, 0., .85) * white) * mix(1.15 - 1.15 * exp(-seen.g / 1.15), seen.g, white) * mix(.3, 1., seam);
    return c + vec3(0., .1, .55) * max(seen.b - seen.r, 0.) * mix(.35, 1., white);
}
// Le film holographique : ses anneaux changent de couleur quand la carte bouge
vec3 foil(vec2 p, vec2 slant) {
    float r = length(p - uFoil.xy) / uFoil.z, turn = dot(slant + uSway * .9, vec2(1.2, -.9)) + uTime * .03;
    float ring = fract(r * 6.5), step = floor(r * 6.5);
    vec3 rainbow = .5 + .5 * cos(6.2832 * (turn * 1.4 + step * .11 + ring * .16 + vec3(.02, .3, .6)));
    float flash = pow(.5 + .5 * cos(6.2832 * (turn + step * .13)), 5.);
    return (mix(vec3(.02, .5, .27), rainbow, .5) * .75 + flash * vec3(.7, 1., .9) * .7) * (.7 + .45 * ring);
}

void main() {
    vec3 X = uModel[0].xyz, Y = uModel[1].xyz;
    float s = uShape.z;
#if LOOK == ${LOOK.glow}
        // Halo vert, plus fort du côté de la lampe, et ombre. uShape : bord, rayon, échelle
        vec2 p = (vUv - .5) * uSize, b = uSize * .5 - 160., to = p - uLamp;
        float d = box(p, b, uShape.y);
        float g = exp(-max(d, 0.) / 46.) * (.09 + .17 / (1. + dot(to, to) / (52000. * s * s))) * uGlow;
        float dark = exp(-max(box(p + vec2(0., 26.), b, uShape.y), 0.) / 20.) * .6;
        color = vec4(vec3(.063, .725, .506) * g, max(g, dark)) * (1. - smoothstep(90., 150., d));
#else

    vec3 n = normalize(vNormal);
    vec3 v = normalize(vec3(uCenter, 800.) - vPos);
    vec3 key = vec3(-.35, .42, .84);

#if LOOK == ${LOOK.metal}
        vec3 r = reflect(-v, n);
        vec3 base = mix(vec3(.62, .65, .64), vec3(1.), pow(1. - max(dot(n, v), 0.), 5.));
        // L'horizon sombre donne le contraste du métal poli
        vec3 e = studio(r, .16) * 1.25 + .16 * smoothstep(-.15, .5, r.y) + .05;
        e += .30 * pow(max(dot(n, key), 0.), 2.);
        color = vec4(toScreen(e * base), 1.);
#elif LOOK == ${LOOK.strap}
        vec3 tex = toLinear(texture(uTex, vUv).rgb);
        float across = vUv.x * 2. - 1.;
        // Le tissu : un sergé fin, et un reflet de satin qui court dans le sens du cordon
        float weave = .88 + .12 * sin(vUv.y * 620. + vUv.x * 46.) * sin(vUv.x * 62.);
        float light = .3 + .9 * max(dot(n, key), 0.);
        vec3 c = tex * light * weave * (1. - .35 * pow(abs(across), 6.));
        c += pow(1. - abs(dot(n, v)), 3.) * .10 * vec3(.5, .8, .7);
        c += studio(reflect(-v, n), .8) * .03 * weave;
        color = vec4(toScreen(c), 1.);
#elif LOOK == ${LOOK.edge}
        // La tranche du verre : la lumière de la lampe ressort par les bords
        vec3 at = vPos - uModel[3].xyz; vec2 to = uLamp - vec2(dot(at, X), dot(at, Y));
        float near = 1. / (1. + dot(to, to) / (26000. * s * s));
        color = vec4(toScreen(TINT * (.08 + near * 1.5) + near * near * .25 + studio(reflect(-v, n), .12) * .5), 1.);
#else

    vec2 p = (vUv - .5) * uSize, half_ = uSize * .5, inner = uSize - 2. * uShape.x;
    float d = box(p, half_, uShape.y);
    float hole = box(p - vec2(0., uSlot.y), vec2(uSlot.x, 7. * s), 7. * s);
    float a = 1. - smoothstep(-.9, .1, max(d, -hole));
    if (a < .01) discard;

    // Sous la surface, tout glisse selon l'angle du regard : plus c'est loin, plus ça bouge
    float facing = max(dot(n, v), 0.);
    vec2 slant = vec2(dot(v, X), dot(v, Y)) / max(facing, .35);
    // Au recto les anneaux entourent la tête, au verso ils partent du logo
#if LOOK == ${LOOK.front}
    vec2 axis = vec2(-14., 46.) * s; const float front = 1.;
#else
    vec2 axis = uFoil.xy; const float front = 0.;
#endif
    float light = .34 + .66 * clamp(dot(n, key) / key.z, 0., 1.2);
    vec2 to = uLamp - p;
    vec3 c = lens(p - slant * 44. * s, axis, .1 * (1. - front)) * mix(.16, .62, front);
    c *= clamp(1.25 - 1.1 * dot(p / uSize, p / uSize) * 2.6, .15, 1.);

#if LOOK == ${LOOK.front}
    {
        vec2 at = p - slant * 13. * s, uv = at / inner + .5;
        vec4 t = texture(uTex, uv);
        vec3 photo = t.rgb / max(t.a, .01), me = toLinear(photo) * (.82 + .26 * light);
        // La version pop art au survol : aplats verts et trame. Elle s'ouvre en cercle depuis la souris.
        float k = min(floor(dot(photo, vec3(.213, .715, .072)) * 5.), 4.) * .75;
        vec3 pop = k < 1. ? mix(vec3(.03, .04, .05), vec3(.08, .45, .35), k) : k < 2. ? mix(vec3(.08, .45, .35), vec3(.4, .85, .65), k - 1.) : mix(vec3(.4, .85, .65), vec3(.9, 1., .95), k - 2.);
        float dots = 1. - .4 * (1. - smoothstep(1., 1.5, length(mod(p, 5. * s) / s - 2.5)));
        float far = distance(p, uTouch), open = ((1. - uReveal) * 800. - 40.) * s, real = smoothstep(open - 26. * s, open + 26. * s, far);
        me = mix(toLinear(clamp((pop - .5) * 1.05 + .5, 0., 1.)) * dots, me, real);
        c *= mix(1.5 * dots, 1., real);
        c = mix(c, me, t.a);
        c += mix(TINT, vec3(1.), .4) * exp(-pow((far - open) / (8. * s), 2.)) * smoothstep(0., .12, uReveal) * smoothstep(1., .88, uReveal) * .8;
        // Le bas s'assombrit : le nom se lit toujours
        c *= 1. - .95 * smoothstep(-.1, -.36, p.y / uSize.y);
    }
#endif

    // Les textes, en surface, avec leur ombre sur ce qui est dessous
    vec2 side = vec2(front * 2. - 1., 1.) / inner;
    vec4 ink = texture(uTex2, p * side + .5);
    c *= 1. - .6 * textureLod(uTex2, (p - slant * 7. * s + vec2(-1.5, 2.5) * s) * side + .5, 2.).a;
    float film = clamp(min(ink.r, ink.b) - ink.g, 0., 1.);
    c = mix(c, toLinear(ink.rgb / max(ink.a, .01)), ink.a * (1. - step(.01, film)));
    c = mix(c, foil(p, slant), film);

    // Le plastique n'est jamais parfaitement plat
    vec3 bump = vec3(sin(p.x * .013 + p.y * .021) + sin(p.y * .034 - p.x * .008), cos(p.y * .017 + p.x * .011), 0.);
    vec3 gn = normalize(n + bump * .014);
    float f = .045 + .955 * pow(1. - max(dot(gn, v), 0.), 5.);
    vec3 gloss = studio(reflect(-v, gn), .10) * f;
    // De temps en temps, une lumière traverse la surface
    gloss += vec3(.55, 1., .85) * .09 * exp(-pow((dot(p, vec2(.86, .5)) / s - mix(-420., 420., min(fract(uTime / 7.) * 3.2, 1.))) / 34., 2.));

    // Le bord est poli en biseau : il montre l'intérieur du verre et renvoie la lampe
    float inside = d + uShape.x, print = 1. - smoothstep(-.7, .3, inside), deep = clamp(-d / uShape.x, 0., 1.);
    vec2 g = outward(p, half_, uShape.y);
    vec3 bn = normalize(n * .8 + (X * g.x + Y * g.y) * mix(.95, .4, deep));
    float near = 1. / (1. + dot(to, to) / (26000. * s * s)), toward = .5 + .5 * dot(g, normalize(to + .01));
    vec3 rim = lens(p - g * 34. * s - slant * 20. * s, axis, 1.) * .3 + TINT * (.03 + near * (.3 + 1.9 * toward * toward)) + pow(toward, 6.) * near * near * 1.1;
    rim += studio(reflect(-v, bn), .06) * (.1 + .9 * pow(1. - max(dot(bn, v), 0.), 4.));
    rim += (line(d + 1.4, 1.8) * .3 + line(inside, 1.3) * .14) * vec3(.6, 1., .85) * light;
    c = mix(rim, c, print) + line(hole - 1.4, 1.8) * vec3(.10, .15, .13);
    // Ombre du mousqueton autour de la fente
    c *= 1. - .5 * exp(-max(hole, 0.) / (9. * s));
    color = vec4(toScreen(c + gloss), 1.) * a * mix(.9, 1., print);
#endif
#endif
}`;
