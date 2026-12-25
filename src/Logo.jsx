// Le logo : le F de Fresnel, traversé par des anneaux de lumière, comme la lentille des phares qui porte ce nom.
// Même tracé et mêmes anneaux que la signature en bas de page.
import { F } from "./logos.js";

const RINGS = ["#0c6248", "#0d7a59", "#0e936a", "#10b981", "#38cb9b", "#6cddb8", "#a0eed3", "#cffae9", "#f4fffb"];

export default function Logo({ className }) {
    return (
        <svg className={className} viewBox="50 0 500 708" aria-hidden="true">
            <clipPath id="logo-f"><path d={F} /></clipPath>
            <path d={F} fill="#0a4634" />
            <g clipPath="url(#logo-f)" fill="none" strokeWidth="54">
                {RINGS.map((color, i) => <circle key={color} cx="50" cy="708" r={i * 102 + 27} stroke={color} style={{ "--i": i }} />)}
            </g>
        </svg>
    );
}
