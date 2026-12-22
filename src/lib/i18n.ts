import type { Content } from "./content";
import type { ProjectCategory, ProjectStatus } from "./projects/schema";

/**
 * The two languages of the portfolio: English at `/` (database content, exactly as before) and Arabic at
 * `/ar/` (this file). Arabic copy lives in code on purpose: the database rows are English, and `/ar/` must
 * show only Arabic, so its content is the Arabic counterpart below rather than a fallback mix.
 */
export type Locale = "en" | "ar";

export type UiStrings = {
  nav: { about: string; stack: string; projects: string; github: string };
  dockLabel: string;
  skipToContent: string;
  portraitAlt: (name: string) => string;
  portraitPlaceholder: string;
  /** Spoken loading status. */
  loading: string;
  /** The loader's word: drawn glyphs in English, typed text (the canvas copy in `loader/snapshot.ts`) in Arabic. */
  loaderWord: string;
  projects: {
    previewAlt: (title: string) => string;
    technologies: string;
    /** Head of the projects index. */
    selectedWork: string;
    /** "04 projects", in the language's own counting. */
    projectCount: (count: number) => string;
    /** The small label over the cover preview, e.g. "Case 01". */
    caseLabel: (index: string) => string;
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
      result: string;
      learnings: string;
      live: string;
      repo: string;
      gallery: string;
      galleryAlt: (title: string, index: number) => string;
      role: string;
      year: string;
      type: string;
      state: string;
      stack: string;
      allProjects: string;
      backToPortfolio: string;
      previous: string;
      next: string;
      moreProjects: string;
    };
  };
  github: {
    loading: string;
    unavailable: string;
    retry: string;
    contributions: (count: string) => string;
    sample: string;
    onDate: (count: number, date: string) => string;
    serviceError: (status: number) => string;
    unreachable: string;
  };
};

export const UI: Record<Locale, UiStrings> = {
  en: {
    nav: { about: "About", stack: "Stack", projects: "Projects", github: "Commits" },
    dockLabel: "Sections",
    skipToContent: "Skip to content",
    portraitAlt: (name) => `Portrait of ${name}`,
    portraitPlaceholder: "Portrait placeholder",
    loading: "Loading…",
    loaderWord: "Loading",
    projects: {
      previewAlt: (title) => `Cover of ${title}`,
      technologies: "Technologies",
      selectedWork: "Selected work",
      projectCount: (count) => `${String(count).padStart(2, "0")} ${count === 1 ? "project" : "projects"}`,
      caseLabel: (index) => `Case ${index}`,
      view: "Open case study",
      empty: "No projects published yet.",
      listLabel: "Project list, scroll to browse",
      category: { web: "Web", mobile: "Mobile", "open-source": "Open source", tool: "Tool" },
      status: { live: "Live", wip: "In progress", mvp: "MVP" },
      details: {
        overview: "Overview",
        problem: "The problem",
        solution: "The solution",
        features: "Key features",
        result: "The result",
        learnings: "What I learned",
        live: "Live site",
        repo: "Source code",
        gallery: "Gallery",
        galleryAlt: (title, index) => `${title}, image ${index}`,
        role: "Role",
        year: "Year",
        type: "Type",
        state: "State",
        stack: "Stack",
        allProjects: "All projects",
        backToPortfolio: "Back to the portfolio",
        previous: "Previous project",
        next: "Next project",
        moreProjects: "More projects",
      },
    },
    github: {
      loading: "Loading commit activity…",
      unavailable: "Commit activity is unavailable right now.",
      retry: "Retry",
      contributions: (count) => `${count} contributions in the last year`,
      sample: "Sample data",
      onDate: (count, date) => `${count} on ${date}`,
      serviceError: (status) => `The service answered ${status}.`,
      unreachable: "The service could not be reached.",
    },
  },
  ar: {
    nav: { about: "من أنا", stack: "المهارات", projects: "المشاريع", github: "المساهمات" },
    dockLabel: "الأقسام",
    skipToContent: "تخط إلى المحتوى",
    portraitAlt: (name) => `صورة ${name}`,
    portraitPlaceholder: "مكان الصورة",
    loading: "جاري التحميل…",
    loaderWord: "جاري التحميل",
    projects: {
      previewAlt: (title) => `غلاف ${title}`,
      technologies: "التقنيات",
      selectedWork: "أعمال مختارة",
      projectCount: (count) => (count === 1 ? "مشروع واحد" : `${String(count).padStart(2, "0")} مشاريع`),
      caseLabel: (index) => `المشروع ${index}`,
      view: "افتح دراسة الحالة",
      empty: "لا توجد مشاريع منشورة بعد.",
      listLabel: "قائمة المشاريع، مرّر للتصفح",
      category: { web: "ويب", mobile: "تطبيق جوال", "open-source": "مفتوح المصدر", tool: "أداة" },
      status: { live: "مباشر", wip: "قيد العمل", mvp: "نسخة أولى" },
      details: {
        overview: "نظرة عامة",
        problem: "المشكلة",
        solution: "الحل",
        features: "أبرز المزايا",
        result: "النتيجة",
        learnings: "ما تعلّمته",
        live: "الموقع المباشر",
        repo: "الشيفرة المصدرية",
        gallery: "معرض الصور",
        galleryAlt: (title, index) => `${title}، صورة ${index}`,
        role: "الدور",
        year: "السنة",
        type: "النوع",
        state: "الحالة",
        stack: "التقنيات",
        allProjects: "كل المشاريع",
        backToPortfolio: "العودة إلى المحفظة",
        previous: "المشروع السابق",
        next: "المشروع التالي",
        moreProjects: "مشاريع أخرى",
      },
    },
    github: {
      loading: "جاري تحميل نشاط المساهمات…",
      unavailable: "نشاط المساهمات غير متاح الآن.",
      retry: "حاول مرة أخرى",
      contributions: (count) => `${count} مساهمة في العام الأخير`,
      sample: "بيانات تجريبية",
      onDate: (count, date) => `${count} في ${date}`,
      serviceError: (status) => `أجابت الخدمة بالرمز ${status}.`,
      unreachable: "تعذّر الوصول إلى الخدمة.",
    },
  },
};

/**
 * The Arabic counterpart of `supabase/seed.sql`, kept in step with it by hand. Tech names stay Latin:
 * they are proper nouns, and Lemonada carries Latin too. `sample` stays true, as in English, until real
 * Arabic content replaces these placeholders.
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
      slug: "project-one",
      title: "المشروع الأول",
      summary: "جملة واحدة عمّا يفعله المشروع، ولمن هو موجّه.",
      year: "2026",
      tags: ["Next.js", "TypeScript"],
      sample: true,
    },
    {
      slug: "project-two",
      title: "المشروع الثاني",
      summary: "جملة ثانية عن كيف كان العمل مع العميل، وعن النتيجة بعد الإطلاق.",
      year: "2026",
      tags: ["React", "Supabase"],
      sample: true,
    },
    {
      slug: "project-three",
      title: "المشروع الثالث",
      summary: "جملة ثالثة قليلة الكلام، كثيرة الدلالة.",
      year: "2025",
      tags: ["Node.js", "PostgreSQL"],
      sample: true,
    },
    {
      slug: "project-four",
      title: "المشروع الرابع",
      summary: "جملة واحدة عن التصميم والحركة في هذا المشروع.",
      year: "2025",
      tags: ["تصميم", "حركة"],
      sample: true,
    },
  ],
};
