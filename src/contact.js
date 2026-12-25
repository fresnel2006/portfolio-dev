export const EMAIL = "traoreangefresnel@gmail.com";
export const CV = "/CV_Dev_Ange_Fresnel_TRAORE.pdf";

// Sur ordinateur, un nouveau message s'ouvre dans Gmail. Sur téléphone, c'est l'application de mail.
const SUBJECT = encodeURIComponent("Contact depuis votre portfolio dev");
export const mailLink = () => (window.matchMedia("(pointer: fine)").matches
    ? { href: `https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}&su=${SUBJECT}`, target: "_blank", rel: "noreferrer" }
    : { href: `mailto:${EMAIL}?subject=${SUBJECT}` });
