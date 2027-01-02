import type { Content } from "./content";
import type { ProjectCategory, ProjectStatus } from "./projects/schema";

/**
 * The two languages of the portfolio: English at `/` (database content, exactly as before) and Arabic at
 * `/ar`. The chrome strings and the about/stack copy live here by hand (those `entries` rows are English and
 * have no Arabic columns). The Projects slide and project pages read the same published `projects` rows in
 * both languages: the Arabic mapping uses the `*_ar` fields and falls back to English for a blank field, and
 * `AR_CONTENT.projects` stays as the offline/no-database fallback for the deck.
 */
export type Locale = "en" | "ar";

/**
 * Arabic count words. The stat already renders the numeral in its own element, so these are the
 * unit words that follow it, chosen with the locale's plural rules (zero/one/two/few/many).
 */
function arContributionWord(n: number): string {
  switch (new Intl.PluralRules("ar").select(n)) {
    case "zero":
    case "few":
      return "مساهمات";
    case "two":
      return "مساهمتان";
    default:
      // 1 and 11+ both take the singular (the latter as tamyiz), unvowelled in the UI.
      return "مساهمة";
  }
}

function arStreakWord(n: number): string {
  switch (new Intl.PluralRules("ar").select(n)) {
    case "zero":
    case "few":
      return "أيام متتالية";
    case "one":
      return "يوم متتالي";
    case "two":
      return "يومان متتاليان";
    case "many":
      return "يومًا متتاليًا";
    default:
      return "يوم متتالي";
  }
}

export type UiStrings = {
  nav: { about: string; stack: string; projects: string; developer: string };
  dockLabel: string;
  skipToContent: string;
  portraitAlt: (name: string) => string;
  portraitPlaceholder: string;
  /** Spoken loading status. */
  loading: string;
  /** The loader's word: drawn glyphs in English, typed text in Arabic. */
  loaderWord: string;
  projects: {
    previewAlt: (title: string) => string;
    technologies: string;
    /** The cue on a row that opens the project's page. */
    view: string;
    empty: string;
    /** Spoken name of the scrollable project list in the stepped layout. */
    listLabel: string;
    category: Record<ProjectCategory, string>;
    status: Record<ProjectStatus, string>;
    details: {
      overview: string;
      problem: string;
      solution: string;
      features: string;
      live: string;
      repo: string;
      gallery: string;
      galleryAlt: (title: string, index: number) => string;
      onThisPage: string;
      counter: (position: number, total: number) => string;
      problemHeading: string;
      problemImageAlt: (title: string) => string;
      solutionHeading: string;
      solutionImageAlt: (title: string) => string;
      stackHeading: string;
      stackIntro: string;
      stackCount: (count: number) => string;
      heroPhoneAlt: (title: string) => string;
      mobile: string;
      mobileHeading: string;
      mobileAlt: (title: string, index: number) => string;
      screensHeading: string;
      screensCount: (count: number) => string;
      role: string;
      year: string;
      type: string;
      state: string;
      stack: string;
      allProjects: string;
      backToPortfolio: string;
      previous: string;
      next: string;
      /** Prefix of the zoom button's label, before the picture's caption. A plain
          string, not a formatter: it crosses into client components. */
      enlarge: string;
      previousImage: string;
      nextImage: string;
      previousScreen: string;
      nextScreen: string;
      screensRegion: string;
      close: string;
      nextCaseStudy: string;
      moreProjects: string;
    };
  };
  developer: {
    tagline: string;
    stars: string;
    forks: string;
    repositories: string;
    followers: string;
    activity: string;
    /** The noun after the total, pluralized for the count. */
    contributions: (count: number) => string;
    older: string;
    newer: string;
    graph: (total: string, year: string) => string;
    onDate: (count: number, date: string) => string;
    less: string;
    more: string;
    streak: string;
    days: (n: number) => string;
    featured: string;
    loading: string;
    unavailable: string;
    retry: string;
    serviceError: (status: number) => string;
    unreachable: string;
  };
};

export const UI: Record<Locale, UiStrings> = {
  en: {
    nav: { about: "About", stack: "Stack", projects: "Projects", developer: "Developer" },
    dockLabel: "Sections",
    skipToContent: "Skip to content",
    portraitAlt: (name) => `Portrait of ${name}`,
    portraitPlaceholder: "Portrait placeholder",
    loading: "Loading…",
    loaderWord: "Loading",
    projects: {
      previewAlt: (title) => `Cover of ${title}`,
      technologies: "Technologies",
      view: "Open case study",
      empty: "No projects published yet.",
      listLabel: "Project list, scroll to browse",
      category: { web: "Web", mobile: "Mobile", "open-source": "Open source", tool: "Tool" },
      status: { live: "Live", wip: "In progress", mvp: "MVP" },
      details: {
        overview: "Overview",
        problem: "Challenge",
        solution: "Solution",
        features: "Key features",
        live: "Visit live site",
        repo: "Source code",
        gallery: "Screens",
        galleryAlt: (title, index) => `${title}, image ${index}`,
        onThisPage: "On this page",
        counter: (position, total) => `Project ${position} of ${total}`,
        problemHeading: "What wasn't working",
        problemImageAlt: (title) => `${title}: the problem, in the product`,
        solutionHeading: "What I built",
        solutionImageAlt: (title) => `${title}: the solution, in the product`,
        stackHeading: "Under the hood",
        stackIntro: "The tools it is built with, from the screens people touch to the services that store the data and do the thinking.",
        stackCount: (count) => String(count).padStart(2, "0"),
        heroPhoneAlt: (title) => `${title} on a phone`,
        mobile: "Phone app",
        mobileHeading: "In your pocket",
        mobileAlt: (title, index) => `${title}, phone screen ${index}`,
        screensHeading: "From inside the product",
        screensCount: (count) => `01 / ${String(count).padStart(2, "0")}`,
        role: "Role",
        year: "Year",
        type: "Type",
        state: "State",
        stack: "Stack",
        allProjects: "All projects",
        backToPortfolio: "Back to the portfolio",
        previous: "Previous project",
        next: "Next project",
        enlarge: "Enlarge:",
        previousImage: "Previous image",
        nextImage: "Next image",
        previousScreen: "Previous screen",
        nextScreen: "Next screen",
        screensRegion: "Product screens, scroll horizontally",
        close: "Close",
        nextCaseStudy: "Next case study",
        moreProjects: "More projects",
      },
    },
    developer: {
      tagline: "Building, breaking and shipping in public. A live snapshot of the work, the momentum and the projects.",
      stars: "Stars",
      forks: "Forks",
      repositories: "Repositories",
      followers: "Followers",
      activity: "Activity",
      contributions: (n) => (n === 1 ? "contribution" : "contributions"),
      older: "Previous year",
      newer: "Next year",
      graph: (total, year) => `${total} contributions in ${year}, day by day`,
      onDate: (count, date) => `${count} on ${date}`,
      less: "Less",
      more: "More",
      streak: "Streak",
      days: (n) => (n === 1 ? "day so far" : "days in a row"),
      featured: "Featured projects",
      loading: "Loading the latest work…",
      unavailable: "The latest work is unavailable right now.",
      retry: "Retry",
      serviceError: (status) => `The service answered ${status}.`,
      unreachable: "The service could not be reached.",
    },
  },
  ar: {
    nav: { about: "من أنا", stack: "المهارات", projects: "المشاريع", developer: "المطوّر" },
    dockLabel: "الأقسام",
    skipToContent: "تخط إلى المحتوى",
    portraitAlt: (name) => `صورة ${name}`,
    portraitPlaceholder: "مكان الصورة",
    loading: "جاري التحميل…",
    loaderWord: "جاري التحميل",
    projects: {
      previewAlt: (title) => `غلاف ${title}`,
      technologies: "التقنيات",
      view: "افتح دراسة الحالة",
      empty: "لا توجد مشاريع منشورة بعد.",
      listLabel: "قائمة المشاريع، مرّر للتصفح",
      category: { web: "ويب", mobile: "تطبيق جوال", "open-source": "مفتوح المصدر", tool: "أداة" },
      status: { live: "مباشر", wip: "قيد العمل", mvp: "نسخة أولى" },
      details: {
        overview: "نظرة عامة",
        problem: "التحدي",
        solution: "الحل",
        features: "أبرز المزايا",
        live: "زيارة الموقع المباشر",
        repo: "الشيفرة المصدرية",
        gallery: "الشاشات",
        galleryAlt: (title, index) => `${title}، صورة ${index}`,
        onThisPage: "في هذه الصفحة",
        counter: (position, total) => `المشروع ${position} من ${total}`,
        problemHeading: "ما الذي لم يكن يعمل",
        problemImageAlt: (title) => `${title}: المشكلة داخل المنتج`,
        solutionHeading: "ما الذي بنيته",
        solutionImageAlt: (title) => `${title}: الحل داخل المنتج`,
        stackHeading: "تحت الغطاء",
        stackIntro: "الأدوات التي بُني بها، من الشاشات التي يستخدمها الناس إلى الخدمات التي تحفظ البيانات وتفكّر.",
        stackCount: (count) => String(count).padStart(2, "0"),
        heroPhoneAlt: (title) => `${title} على الهاتف`,
        mobile: "تطبيق الهاتف",
        mobileHeading: "في جيبك",
        mobileAlt: (title, index) => `${title}، شاشة الهاتف ${index}`,
        screensHeading: "من داخل المنتج",
        screensCount: (count) => `01 / ${String(count).padStart(2, "0")}`,
        role: "الدور",
        year: "السنة",
        type: "النوع",
        state: "الحالة",
        stack: "التقنيات",
        allProjects: "كل المشاريع",
        backToPortfolio: "العودة إلى المحفظة",
        previous: "المشروع السابق",
        next: "المشروع التالي",
        enlarge: "تكبير:",
        previousImage: "الصورة السابقة",
        nextImage: "الصورة التالية",
        previousScreen: "الشاشة السابقة",
        nextScreen: "الشاشة التالية",
        screensRegion: "شاشات المنتج، مرّر أفقيًا",
        close: "إغلاق",
        nextCaseStudy: "دراسة الحالة التالية",
        moreProjects: "مشاريع أخرى",
      },
    },
    developer: {
      tagline: "أبني وأجرّب وأنشر علنًا. لمحة حيّة عن العمل والزخم والمشاريع.",
      stars: "النجوم",
      forks: "التفرّعات",
      repositories: "المستودعات",
      followers: "المتابعون",
      activity: "النشاط",
      contributions: (n) => arContributionWord(n),
      older: "العام السابق",
      newer: "العام التالي",
      graph: (total, year) => `إجمالي المساهمات في ${year}، يومًا بيوم: ${total}`,
      onDate: (count, date) => `${count} ${arContributionWord(count)} في ${date}`,
      less: "أقل",
      more: "أكثر",
      streak: "الاستمرارية",
      days: (n) => arStreakWord(n),
      featured: "مشاريع مختارة",
      loading: "جاري تحميل أحدث الأعمال…",
      unavailable: "أحدث الأعمال غير متاحة الآن.",
      retry: "حاول مرة أخرى",
      serviceError: (status) => `أجابت الخدمة بالرمز ${status}.`,
      unreachable: "تعذّر الوصول إلى الخدمة.",
    },
  },
};

/**
 * The Arabic counterpart of the English content, kept in step with it by hand.
 *
 * A project entry's `slug` must be the same slug its `projects` row has: that is
 * what pairs `/projects/<slug>` with `/ar/projects/<slug>` and lets the language
 * switch stay on the same project. These cards are the Arabic deck's fallback when
 * the database is unavailable or empty; when published rows exist the deck maps those
 * with the `*_ar` fields instead. Tech names stay Latin: they are proper nouns,
 * and IBM Plex Sans Arabic carries Latin too. `sample` stays true until the owner replaces
 * the copy with their own words.
 */
export const AR_CONTENT: Content = {
  about: {
    name: "مهند درويش",
    role: "مطوّر برمجيات",
    intro: "مطوّر أبني منتجات ويب هادئة وسريعة، من أول رسم تخطيطي حتى الإنتاج.",
    bio: "فقرة قصيرة عن من أنت، وما الذي تبنيه، وما الذي يهمّك. استبدل هذا النص بنصّك الخاص.",
    sample: true,
  },
  stack: [
    { group: "الواجهة الأمامية", items: ["React", "Next.js", "TypeScript", "CSS"], sample: true },
    { group: "الخلفية", items: ["Node.js", "PostgreSQL", "Supabase", "REST"], sample: true },
    { group: "الأدوات", items: ["Git", "Docker", "Playwright", "Vercel"], sample: true },
  ],
  projects: [
    {
      // The counterpart of the published `talab` row. Keep the slug identical.
      slug: "talab",
      title: "طلب",
      summary: "نظام لإدارة الطلبات الواردة من واتساب، من استلام الرسالة حتى تسليم الطلب.",
      year: "",
      tags: ["Next.js"],
      image:
        "https://vumawznrvzuhwzixinhh.supabase.co/storage/v1/object/public/project-images/3bfee4d4-180b-408d-87bc-546786b07e47.webp",
      sample: true,
    },
  ],
};
