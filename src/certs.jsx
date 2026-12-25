// ─── Données ────────────────────────────────────────────────────────────────
export const orgLogos = {
    Coursera: (
        <svg width="18" height="18" viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="16" r="16" fill="#0056D2" />
            <path d="M16 8a8 8 0 100 16A8 8 0 0016 8zm0 2.5a5.5 5.5 0 110 11 5.5 5.5 0 010-11zm0 2a3.5 3.5 0 100 7 3.5 3.5 0 000-7z" fill="#fff" />
        </svg>
    ),
    IBM: (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="32" height="32" rx="4" fill="#1F70C1" /><text x="16" y="20.5" textAnchor="middle" fontFamily="Arial" fontWeight="900" fontSize="12" fill="white">IBM</text></svg>
    ),
    Google: (
        <svg width="18" height="18" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#fff" /><path d="M28 16.18c0-.63-.06-1.25-.16-1.84H16v3.48h6.72a5.74 5.74 0 01-2.49 3.77v3.13h4.03C26.6 22.63 28 19.65 28 16.18z" fill="#4285F4" /><path d="M16 28c3.38 0 6.22-1.12 8.29-3.04l-4.03-3.13c-1.12.75-2.55 1.19-4.26 1.19-3.27 0-6.04-2.21-7.03-5.18H4.84v3.23A12.98 12.98 0 0016 28z" fill="#34A853" /><path d="M8.97 17.84A7.8 7.8 0 018.56 16c0-.64.11-1.26.41-1.84V10.9H4.84A13 13 0 004 16c0 2.09.5 4.07 1.38 5.84l4.59-4z" fill="#FBBC05" /><path d="M16 10.02c1.84 0 3.5.63 4.8 1.87l3.6-3.6A12.96 12.96 0 0016 4 12.98 12.98 0 004.84 10.9l4.13 3.26C9.97 11.2 12.73 10.02 16 10.02z" fill="#EA4335" /></svg>
    ),
    Microsoft: (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="15" height="15" x="1" y="1" fill="#F25022" /><rect width="15" height="15" x="17" y="1" fill="#7FBA00" /><rect width="15" height="15" x="1" y="17" fill="#00A4EF" /><rect width="15" height="15" x="17" y="17" fill="#FFB900" /></svg>
    ),
    Meta: (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0866FF" /><path d="M7 20c0 2.2 1.1 3.5 2.9 3.5 1.4 0 2.2-.7 3.4-2.6l1.1-1.8.6 1c1.1 1.9 1.9 2.7 3.3 2.7 1.8 0 2.9-1.3 2.9-3.5 0-1.5-.7-2.7-2-3.6l-.7-.4.7-.5c1-.8 1.6-1.8 1.6-3 0-2.1-1.3-3.3-3.2-3.3-1.2 0-2 .5-3 2L16 12l-.6-1c-.9-1.5-1.8-2-3-2-1.9 0-3.2 1.2-3.2 3.3 0 1.2.6 2.2 1.6 3l.7.5-.7.4C9.5 17.2 7 18.3 7 20z" fill="white" /></svg>
    ),
    LearnQuest: (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#FF6B35" /><text x="5" y="21" fontFamily="Arial" fontWeight="700" fontSize="11" fill="white">LQ</text></svg>
    ),
    Edureka: (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#29A8E0" /><text x="4" y="21" fontFamily="Arial" fontWeight="700" fontSize="10" fill="white">edu</text></svg>
    ),
    EDUCBA: (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#1E3A5F" /><text x="3" y="20" fontFamily="Arial" fontWeight="700" fontSize="9" fill="#F5A623">EDU</text></svg>
    ),
    SkillUp: (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#6C3AC7" /><text x="3" y="21" fontFamily="Arial" fontWeight="700" fontSize="10" fill="white">SU</text></svg>
    ),
    Packt: (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#EB7035" /><text x="3" y="21" fontFamily="Arial" fontWeight="700" fontSize="9" fill="white">PKT</text></svg>
    ),
    "Johns Hopkins": (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#002D72" /><text x="5" y="21" fontFamily="Arial" fontWeight="700" fontSize="11" fill="#9E8A40">JH</text></svg>
    ),
    "Duke University": (
        <svg width="18" height="18" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#003087" /><text x="3" y="21" fontFamily="Arial" fontWeight="700" fontSize="10" fill="#C84B12">Duke</text></svg>
    ),
};

// ─── Certifications : DEV en premier, DATA & CLOUD après ────────────────────
export const certifications = [
    // Flutter
    { title: "Flutter et Dart\u00a0: iOS, Android & Mobile", org: "IBM", category: "flutter", badge: "Mobile", url: "https://www.coursera.org/account/accomplishments/records/YSMCFTL77M6W" },
    { title: "Notifications et publication d'applications", org: "SkillUp", category: "flutter", badge: "Mobile", url: "https://www.coursera.org/account/accomplishments/records/7KOK2KN2BYX4" },
    { title: "Gestion avancée de l'UI et de l'état", org: "Packt", category: "flutter", badge: "Flutter", url: "https://www.coursera.org/account/accomplishments/records/QUF2Z3C3U23U" },
    // Web
    { title: "Principes de conception UX", org: "Google", category: "web", badge: "UX/UI", url: "https://www.coursera.org/account/accomplishments/records/2KIF87JJK4S2" },
    { title: "Conception d'interfaces UI/UX", org: "IBM", category: "web", badge: "Design", url: "https://www.coursera.org/account/accomplishments/records/91FAMH0J96G7" },
    { title: "Introduction au développement web", org: "Microsoft", category: "web", badge: "Web", url: "https://www.coursera.org/account/accomplishments/records/EQ6K7AJ8RCYZ" },
    { title: "Introduction à FastAPI", org: "Duke University", category: "web", badge: "Backend", url: "https://www.coursera.org/account/accomplishments/records/6HZ5OE8E7OAV" },
    { title: "Introduction à CSS3", org: "Johns Hopkins", category: "web", badge: "Frontend", url: "https://www.coursera.org/account/accomplishments/records/3DK1ZKHBPO43" },
    // Java
    { title: "Spring Framework pour Java", org: "SkillUp", category: "java", badge: "Backend", url: "https://www.coursera.org/account/accomplishments/records/C8ZAICLR4OP7" },
    { title: "Spring MVC, Spring Boot et REST", org: "LearnQuest", category: "java", badge: "Java", url: "https://www.coursera.org/account/accomplishments/records/57DQ2Y13GZEZ" },
    // SQL
    { title: "Joints SQL", org: "Coursera", category: "sql", badge: "SQL", url: "https://www.coursera.org/account/accomplishments/records/L3F7102BB09G" },
    { title: "Bases de données et SQL pour la science des données", org: "IBM", category: "sql", badge: "SQL", url: "https://www.coursera.org/account/accomplishments/records/O67Q78EDCJ6L" },
    { title: "Comprendre la syntaxe SQL de base", org: "Coursera", category: "sql", badge: "SQL", url: "https://www.coursera.org/account/accomplishments/records/ISGDE4U9RNQQ" },
    { title: "Analyse de données avec SQL", org: "Coursera", category: "sql", badge: "SQL", url: "https://www.coursera.org/account/accomplishments/records/MKKZXZJ9WFNT" },
    { title: "Fondations SQL", org: "Microsoft", category: "sql", badge: "SQL", url: "https://www.coursera.org/account/accomplishments/records/O37T7NBNHQG9" },
    // PySpark
    { title: "Analyse de données avec PySpark", org: "Coursera", category: "pyspark", badge: "PySpark", url: "https://www.coursera.org/account/accomplishments/records/Q8CG52OJ6KRJ" },
    { title: "Introduction à PySpark", org: "Edureka", category: "pyspark", badge: "PySpark", url: "https://www.coursera.org/account/accomplishments/records/MQREA033HWI3" },
    { title: "Prédiction de l'admission avec PySpark ML", org: "Coursera", category: "pyspark", badge: "ML", url: "https://www.coursera.org/account/accomplishments/records/Q4M9M3HVR5YU" },
    { title: "PySpark & Python\u00a0: Guide pratique", org: "EDUCBA", category: "pyspark", badge: "PySpark", url: "https://www.coursera.org/account/accomplishments/records/9KUQA9QYH7FS" },
    { title: "Fondations PySpark", org: "Coursera", category: "pyspark", badge: "Data", url: "https://www.coursera.org/account/accomplishments/records/1G8YM43NJCAO" },
    // Cloud et bases
    { title: "Fondements de la base de données Oracle", org: "LearnQuest", category: "cloud", badge: "Database", url: "https://www.coursera.org/account/accomplishments/records/SIF9HZJYXQJK" },
    { title: "Microsoft Azure SQL", org: "Microsoft", category: "cloud", badge: "Cloud", url: "https://www.coursera.org/account/accomplishments/records/7GJA7ZOMXM0I" },
    { title: "Introduction au génie logiciel", org: "IBM", category: "cloud", badge: "Software", url: "https://www.coursera.org/account/accomplishments/records/NNGWRYNINLR3" },
    { title: "Créez votre premier programme Python", org: "Coursera", category: "cloud", badge: "Python", url: "https://www.coursera.org/account/accomplishments/records/L080KBTRNY2X" },
    { title: "Introduction au développement Android", org: "Meta", category: "cloud", badge: "Mobile", url: "https://www.coursera.org/account/accomplishments/records/7UB2GXHKMNEA" },
];

// Les onglets, avec les catégories que chacun garde
export const certTabs = [
    { label: "Tout" },
    { label: "Flutter", keep: ["flutter"] },
    { label: "Développement Web", keep: ["web"] },
    { label: "Java", keep: ["java"] },
    { label: "SQL", keep: ["sql"] },
    { label: "PySpark", keep: ["pyspark"] },
    { label: "Cloud", keep: ["cloud"] },
];
