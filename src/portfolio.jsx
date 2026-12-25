import { memo, useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import styles from "./Portfolio.module.css";
import portrait from './assets/portrait.webp';
import Badge from "./Badge.jsx";
import Icon from "./Icon.jsx";
import Logo from "./Logo.jsx";
import Cursor from "./Cursor.jsx";
import { Marquee, SplitText } from "./Effects.jsx";
import Swarm from "./Swarm.jsx";
import Voyage from "./Voyage.jsx";
import Build from "./Build.jsx";
import Footer from "./Footer.jsx";
import ScrollRail from "./ScrollRail.jsx";
import Journey from "./Journey.jsx";
import { CV, mailLink } from "./contact.js";
import { prefersReducedMotion } from "./motion.js";
import { projects } from "./projects.js";
import { Services } from "./Sections.jsx";
import Certifications from "./Certifications.jsx";
import { certTabs, certifications, orgLogos } from "./certs.jsx";

const GITHUB = "https://github.com/fresnel2006";

// ─── SVG inline réutilisables ────────────────────────────────────────────────

const PySparkSvg = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2C8.5 2 6 4 6 4S3 3.5 2 6c1 0 2 .5 2.5 1.5C3.5 8.5 3 10 3 11c0 3.5 2.5 5.5 5 6.5L6 21h12l-2-3.5c2.5-1 5-3 5-6.5 0-1-.5-2.5-1.5-3.5C20 6.5 21 6 22 6c-1-2.5-4-2-4-2S15.5 2 12 2z" fill="#E25A1B" />
        <circle cx="9" cy="11" r="1.5" fill="white" opacity="0.9" />
        <circle cx="15" cy="11" r="1.5" fill="white" opacity="0.9" />
    </svg>
);

// Pandas en deux tons, comme le vrai logo
const PandasSvg = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#fff" d="M16.922 0h2.623v18.104h-2.623zM12.796 5.903h2.623v5.446h-2.623zM12.796 17.1h2.623v5.446h-2.623zM4.456 5.896h2.622V24H4.455zM8.669 12.606h2.623v5.447H8.67zM8.669 1.419h2.623v5.446H8.67z" />
        <path fill="#ffca00" d="M8.669 8.455h2.623v2.57H8.67z" />
        <path fill="#e70488" d="M12.796 12.94h2.623v2.57h-2.623z" />
    </svg>
);

// Le logo éclair de Supabase
const SupabaseSvg = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path d="M13.5 2 4 14.5h7.2L10.5 22 20 9.5h-7.2L13.5 2z" fill="#3ECF8E" />
    </svg>
);

// Le logo officiel de Figma, dans ses cinq couleurs
const FigmaSvg = ({ className }) => (
    <svg className={className} viewBox="0 0 38 57" xmlns="http://www.w3.org/2000/svg">
        <path d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z" fill="#1ABCFE" />
        <path d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z" fill="#0ACF83" />
        <path d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z" fill="#FF7262" />
        <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z" fill="#F24E1E" />
        <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z" fill="#A259FF" />
    </svg>
);

// ─── Mes technos : une seule source pour l'icône, le nom et la couleur ───────
// DÉVELOPPEMENT en premier, DATA & CLOUD après. level : seulement là où il est affiché.
const tech = {
    Flutter: { cls: styles.textFlutter, icon: "flutter", level: "80%" },
    React: { cls: styles.textReact, icon: "react", level: "60%" },
    HTML5: { cls: styles.textHtml, icon: "html", level: "70%" },
    CSS3: { cls: styles.textCss, icon: "css", level: "70%" },
    "Spring Boot": { cls: styles.textSpring, icon: "spring", level: "60%" },
    FastAPI: { cls: styles.textFastapi, icon: "fastapi", level: "30%" },
    Java: { cls: styles.textJava, icon: "java" },
    Laravel: { cls: styles.textLaravel, icon: "laravel" },
    PHP: { cls: styles.textPhp, icon: "php" },
    Figma: { cls: styles.textFigma, Svg: FigmaSvg },
    WordPress: { cls: styles.textWordpress, icon: "wordpress" },
    Git: { cls: styles.textGit, icon: "git" },
    PySpark: { cls: styles.textPyspark, Svg: PySparkSvg, level: "70%" },
    Pandas: { cls: styles.textPandas, Svg: PandasSvg, level: "70%" },
    SQL: { cls: styles.textSql, icon: "postgresql", level: "70%" },
    Supabase: { cls: styles.textSupabase, Svg: SupabaseSvg },
    PostgreSQL: { cls: styles.textSql, icon: "postgresql" },
    Firebase: { cls: styles.textFirebase, icon: "firebase" },
    Python: { cls: styles.textPython, icon: "python" },
};

const shelf = [
    "Flutter", "React", "HTML5", "CSS3", "Spring Boot", "FastAPI", "Java", "Laravel", "PHP", "Figma", "WordPress", "Git",
    "PySpark", "Pandas", "Supabase", "PostgreSQL", "Firebase", "Python",
];

const skillBlocks = [
    {
        title: "Développement",
        levels: ["Flutter", "HTML5", "CSS3", "React", "Spring Boot", "FastAPI"],
        tools: ["Laravel", "PHP", "WordPress", "Figma"],
    },
    {
        title: "Data & Cloud",
        levels: ["PySpark", "Pandas", "SQL"],
        tools: ["Supabase", "Firebase", "Git"],
    },
];

// ─── Composant Navbar ────────────────────────────────────────────────────────

function Navbar() {
    return (
        <header className={styles.navbar}>
            <div className={styles.navContainer}>
                <a href="#about" className={styles.navLogo} aria-label="TRAORE Ange Fresnel, haut de la page">
                    <Logo className={styles.logoMark} />
                    <span className={styles.logoText}>TRAORE Ange Fresnel</span>
                </a>
                <nav className={styles.navLinks}>
                    <a href="#about" className={styles.navLinkHidden}>À propos</a>
                    <a href="#experience" className={styles.navLinkHidden}>Expérience</a>
                    <a href="#visite" className={styles.navLinkHidden}>Projets</a>
                    <a href="#skills" className={styles.navLinkHidden}>Compétences</a>
                    <a href="#certifications" className={styles.navLinkHidden}>Certifications</a>
                    <a href={GITHUB} target="_blank" rel="noreferrer" className={styles.btnGithub}>
                        <Icon name="github" /> GitHub
                    </a>
                    <a {...mailLink()} className={styles.btnPrimarySm}>Me contacter</a>
                </nav>
            </div>
        </header>
    );
}

// ─── Composant Hero ──────────────────────────────────────────────────────────

function Hero({ ready, intro }) {
    const titleRef = useRef(null);

    // Les anneaux de lumière du titre suivent la souris
    useEffect(() => {
        let raf = 0;
        const onMove = (e) => {
            if (raf || e.pointerType === "touch") return;
            raf = requestAnimationFrame(() => {
                raf = 0;
                const el = titleRef.current, box = el?.getBoundingClientRect();
                if (!box || box.bottom < 0) return;
                el.style.setProperty("--x", `${Math.round(e.clientX - box.left - box.width / 2)}px`);
                el.style.setProperty("--y", `${Math.round(e.clientY - box.top - box.height / 2)}px`);
            });
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", onMove); };
    }, []);

    return (
        <section id="about" className={`${styles.heroSection} ${ready ? styles.heroReady : ""}`}>
            <div className={styles.heroContainer}>
                <div>
                    <div className={styles.heroBadges}>
                        <div className={styles.badgeStatus}>
                            <span className={styles.statusDot}></span>
                            Disponible pour stages & projets
                        </div>
                        <a href="#visite" className={styles.badgeNew}>
                            <span>Nouveau</span> GVIP est en ligne →
                        </a>
                    </div>
                    <span className={styles.monoLabel}>{"// web · mobile · data - Abidjan"}</span>
                    <h1 ref={titleRef} className={styles.heroTitle}>
                        <span className={styles.heroLine}><SplitText text="Développeur" delay={0} step={0.018} /></span>
                        <span className={`${styles.heroLine} ${styles.heroAccent}`}><SplitText text="Fullstack" delay={0.1} step={0.018} /></span>
                        <span className={styles.titleLight} aria-hidden="true" />
                    </h1>
                    <p className={styles.heroDescription}>
                        Passionné par le développement, je suis en formation en informatique et je
                        construis des applications web et mobiles complètes, des interfaces
                        soignées avec React et Flutter jusqu'aux API robustes avec Spring Boot
                        et FastAPI.
                    </p>
                    <div className={styles.heroActions}>
                        <a href={CV} download className={styles.btnPrimary}>
                            <svg className={styles.arrowIcon} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 3v13m0 0 5.5-5.5M12 16l-5.5-5.5M4 21h16" />
                            </svg>
                            Télécharger mon CV
                        </a>
                        <a href="#visite" className={styles.btnSecondary}>Voir mes projets</a>
                        <a href={GITHUB} target="_blank" rel="noreferrer" className={styles.btnSecondary}>
                            Voir GitHub
                            <svg className={styles.arrowIcon} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                            </svg>
                        </a>
                    </div>
                </div>
                <div className={styles.heroImageWrapper}>
                    {/* Portrait accroché à un cordon : la photo passe en vert au survol */}
                    <Badge photo={portrait} intro={intro} />
                </div>
                <div className={styles.heroMore}>
                    <p>
                        Je connecte ces applications à des bases de données et services cloud
                        (Firebase, Supabase, PostgreSQL) pour livrer des produits fonctionnels
                        de bout en bout, et j'aime aussi structurer et exploiter la donnée
                        quand un projet le demande (SQL, PySpark, Pandas).
                    </p>
                    <p>
                        Curieux, rigoureux et motivé, je continue d'apprendre chaque jour
                        pour maîtriser web, mobile et backend, et construire des solutions
                        qui servent vraiment les gens.
                    </p>
                    {/* Étagère technos : chaque icône affiche son nom au survol */}
                    <div className={styles.miniTechShelf}>
                        {shelf.map((label) => {
                            const { cls, icon, Svg } = tech[label];
                            return (
                                <div key={label} className={`${styles.shelfIcon} ${cls}`} data-tooltip={label}>
                                    {Svg ? <Svg className={styles.shelfSvgIcon} /> : <Icon name={icon} />}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </section>
    );
}

// ─── Composant Skills ────────────────────────────────────────────────────────

const TechMark = ({ name }) => {
    const { cls, icon, Svg } = tech[name];
    return Svg ? <Svg className={styles.techSvgIcon} /> : <Icon name={icon} className={cls} />;
};

function Skills() {
    return (
        <section id="skills" className={styles.sectionTech}>
            <div className={styles.sectionHeader}>
                <span className={styles.sectionTag}>Expertise</span>
                <h2 className={styles.sectionTitle}>Compétences & Technologies</h2>
                <p className={styles.sectionSubtitle}>Niveau de maîtrise théorique et pratique basé sur mes projets.</p>
            </div>
            <div className={styles.skillsWrapper}>
                {skillBlocks.map(({ title, levels, tools }, i) => (
                    <div key={title} className={`${styles.skillsCategory} ${i ? styles.mt12 : ""}`}>
                        <h3>{title}</h3>
                        <div className={styles.badgeGrid}>
                            {levels.map((name) => (
                                <div key={name} className={styles.techBadgePro}>
                                    <div className={styles.badgeMain}><TechMark name={name} />{name}</div>
                                    <span className={`${styles.techLevel} ${tech[name].cls}`}>{tech[name].level}</span>
                                </div>
                            ))}
                        </div>
                        <div className={`${styles.badgeGridSimple} ${styles.mt12}`}>
                            {tools.map((name) => <div key={name} className={styles.techBadgeSimple}><TechMark name={name} />{name}</div>)}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}

// ─── Composant Projects ──────────────────────────────────────────────────────

const categoryLabels = { web: "Web", mobile: "Mobile", data: "Data" };
const projectTabs = [["Tout", "all"], ...Object.entries(categoryLabels).map(([value, label]) => [label, value])];
const inTab = (value) => (value === "all" ? projects : projects.filter((p) => p.category === value));
const inScene = projects.filter((p) => p.screen);
const BESIDE = "(min-width: 1040px)"; // le détail est à côté de la liste, comme dans le CSS

// Le site en direct d'abord, puis le code de chaque partie. Le bouton blanc : le code, ou le site s'il est seul
function ProjectLinks({ links }) {
    const codes = links.filter((link) => !link.live).length;
    return (
        <div className={styles.dashActions}>
            {links.map(({ label, url, live }) => (
                <a key={url} href={url} target="_blank" rel="noreferrer" className={live && codes ? undefined : styles.dashCode}>
                    <Icon name={live ? "external" : "github"} /> {live ? label : codes > 1 ? `Code ${label}` : "Voir le code"}
                </a>
            ))}
        </div>
    );
}

function ProjectDetail({ counts, intro, text, features, code, links, tags }) {
    return (
        <div className={styles.projDetail}>
            <dl className={styles.projCounts}>
                {counts.map(([value, what]) => (
                    <div key={value + what}>{what && <dt>{what}</dt>}<dd data-words={what && /^\d/.test(value) ? undefined : ""}>{value}</dd></div>
                ))}
            </dl>
            <p className={styles.projIntro}>{intro}</p>
            <p className={styles.projText}>{text}</p>
            {features ? (
                <ul className={styles.projFeatures}>
                    {features.map(([icon, name, what]) => <li key={name}><Icon name={icon} /><strong>{name}</strong><span>{what}</span></li>)}
                </ul>
            ) : code && (
                <>
                    <p className={styles.projCodeTitle}>Dans le code</p>
                    <dl className={styles.projCode}>
                        {code.map(([line, what, icon], n) => (
                            <div key={line} style={{ "--n": n }}>
                                <dt><code>{line}</code></dt>
                                <dd>{icon && <Icon name={icon} />}{what}</dd>
                            </div>
                        ))}
                    </dl>
                </>
            )}
            <div className={styles.projFoot}>
                <ProjectLinks links={links} />
                <p>{tags.map((t) => <span key={t}>{t}</span>)}</p>
            </div>
        </div>
    );
}

const Projects = memo(function Projects({ ready }) {
    const [filter, setFilter] = useState("all");
    const [active, setActive] = useState(projects[0].title);
    const [picked, setPicked] = useState(null);
    const anchor = useRef(null);

    const choose = (value) => {
        setFilter(value);
        setActive(inTab(value)[0].title);
    };
    // Sur téléphone le détail s'ouvre sous la ligne : elle reste sous le doigt quand l'autre se ferme
    const open = (title, button) => {
        anchor.current = { button, top: button.getBoundingClientRect().top };
        setActive(title);
    };
    useLayoutEffect(() => {
        if (!anchor.current) return;
        const { button, top } = anchor.current, shift = button.getBoundingClientRect().top - top;
        anchor.current = null;
        if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
    }, [active]);

    return (
        <section id="projects">
            <Build projects={inScene} picked={picked} ready={ready} onPick={(title) => { setPicked(title); setFilter("all"); setActive(title); }}>
                <div className={`${styles.sectionHeader} ${styles.buildHeader}`}>
                    <span className={styles.sectionTag}>Écrire, assembler, livrer</span>
                    <h2 className={styles.sectionTitle}>Du code à l'application</h2>
                    <p className={styles.sectionSubtitle}>De vraies lignes de mes projets&nbsp;: elles passent l'anneau et deviennent ce que l'on voit à l'écran.</p>
                </div>
            </Build>

            <div id="projets-detail" className={styles.sectionProjects}>
                <div className={styles.projMenu}>
                    {projectTabs.map(([label, value]) => (
                        <button key={value} type="button" aria-pressed={filter === value} onClick={() => choose(value)}>{label} ({inTab(value).length})</button>
                    ))}
                </div>

                <ol className={styles.projList}>
                    {inTab(filter).map((project, i) => {
                        const { title, category } = project, on = title === active;
                        return (
                            <li key={title}>
                                <button
                                    type="button"
                                    className={`${styles.projHead} ${on ? styles.projHeadOn : ""}`}
                                    aria-expanded={on}
                                    onClick={(e) => open(title, e.currentTarget)}
                                    onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setActive(title); }}
                                    onPointerEnter={(e) => { if (e.pointerType === "mouse" && window.matchMedia(BESIDE).matches) setActive(title); }}
                                >
                                    <span className={styles.projNum}>{String(i + 1).padStart(2, "0")}</span>
                                    <span className={styles.projName}>{title}</span>
                                    <span className={styles.projKind}>{categoryLabels[category]}</span>
                                </button>
                                {on && <ProjectDetail {...project} />}
                            </li>
                        );
                    })}
                </ol>
            </div>
        </section>
    );
});

// ─── Composant racine ────────────────────────────────────────────────────────

const marqueeWords = ["Web", "Mobile", "Data", "Flutter", "React", "FastAPI", "Firebase", "PySpark"];

// Ces parties ne changent jamais : gardées telles quelles, l'ouverture du site ne les recalcule pas
const navbar = <Navbar />;
const intro = (
    <>
        <Marquee words={marqueeWords} />
        <Journey />
    </>
);
const skills = (
    <>
        <Services />
        <Skills />
    </>
);

export default function Portfolio() {
    // L'ouverture avec les curseurs se joue à chaque arrivée sur la page
    const [loading, setLoading] = useState(() => !prefersReducedMotion());
    const [ready, setReady] = useState(!loading);

    // Le titre s'anime quand les curseurs ont tracé son cadre
    const reveal = useCallback(() => setReady(true), []);

    const finishLoading = useCallback(() => setLoading(false), []);

    useEffect(() => {
        if (!prefersReducedMotion()) document.documentElement.style.scrollBehavior = "smooth";

        // Apparition des cartes et des titres de section au défilement
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add(styles.revealVisible);
                    observer.unobserve(entry.target);
                }
            });
        }, { rootMargin: "150% 0px 150% 0px" });
        document
            .querySelectorAll(`.${styles.reveal}, .${styles.sectionHeader}, .${styles.serviceRow}`)
            .forEach((el) => observer.observe(el));
        return () => observer.disconnect();
    }, []);

    return (
        <>
            <Cursor ready={!loading} />
            {navbar}
            <Hero ready={ready} intro={loading} />
            {/* Qui je suis, puis ce que j'ai fait : l'expérience, les applications, et comment elles sont construites */}
            {intro}
            <Voyage ready={!loading} />
            <Projects ready={!loading} />
            {skills}
            <Certifications
                items={certifications} tabs={certTabs} logos={orgLogos} ready={!loading}
                subtitle={`${certifications.length} certifications obtenues en Data Engineering, Web, Mobile & Cloud`}
            />
            <Footer ready={!loading} />
            <ScrollRail visible={ready} />
            {!prefersReducedMotion() && <Swarm opening={loading} onReveal={reveal} onDone={finishLoading} />}
        </>
    );
}
