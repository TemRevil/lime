import type { Content } from "./content";
import type { ProjectCategory, ProjectStatus } from "./projects/schema";

/**
 * The two languages of the portfolio: English at `/` (database content, exactly as before) and Arabic at
 * `/ar/` (this file). Arabic copy lives in code on purpose: the database rows are English, and `/ar/` must
 * show only Arabic, so its content is the Arabic counterpart below rather than a fallback mix.
 */
export type Locale = "en" | "ar";

export type UiStrings = {
  nav: { about: string; stack: string; projects: string; testimonials: string; github: string };
  dockLabel: string;
  skipToContent: string;
  portraitAlt: (name: string) => string;
  portraitPlaceholder: string;
  /** Spoken loading status. */
  loading: string;
  /** The loader's word: drawn glyphs in English, typed text (the canvas copy in `loader/snapshot.ts`) in Arabic. */
  loaderWord: string;
  projects: {
    preview: string;
    previewAlt: (title: string) => string;
    technologies: string;
    /** Visible cue on a card that opens the details modal. */
    view: string;
    /** Accessible name of the whole-card button that opens the details modal. */
    viewLabel: (title: string) => string;
    close: string;
    empty: string;
    category: Record<ProjectCategory, string>;
    status: Record<ProjectStatus, string>;
    details: {
      problem: string;
      solution: string;
      features: string;
      learnings: string;
      live: string;
      repo: string;
      gallery: string;
      galleryAlt: (title: string, index: number) => string;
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
    nav: { about: "About", stack: "Stack", projects: "Projects", testimonials: "Clients", github: "Commits" },
    dockLabel: "Sections",
    skipToContent: "Skip to content",
    portraitAlt: (name) => `Portrait of ${name}`,
    portraitPlaceholder: "Portrait placeholder",
    loading: "Loading…",
    loaderWord: "Loading",
    projects: {
      preview: "Preview",
      previewAlt: (title) => `Preview of ${title}`,
      technologies: "Technologies",
      view: "View project",
      viewLabel: (title) => `View project: ${title}`,
      close: "Close",
      empty: "No projects published yet.",
      category: { web: "Web", mobile: "Mobile", "open-source": "Open source", tool: "Tool" },
      status: { live: "Live", wip: "In progress", mvp: "MVP" },
      details: {
        problem: "The problem",
        solution: "The solution",
        features: "Key features",
        learnings: "What I learned",
        live: "Live site",
        repo: "Source code",
        gallery: "Gallery",
        galleryAlt: (title, index) => `${title}, image ${index}`,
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
    nav: { about: "من أنا", stack: "المهارات", projects: "المشاريع", testimonials: "العملاء", github: "المساهمات" },
    dockLabel: "الأقسام",
    skipToContent: "تخط إلى المحتوى",
    portraitAlt: (name) => `صورة ${name}`,
    portraitPlaceholder: "مكان الصورة",
    loading: "جاري التحميل…",
    loaderWord: "جاري التحميل",
    projects: {
      preview: "معاينة",
      previewAlt: (title) => `معاينة ${title}`,
      technologies: "التقنيات",
      view: "عرض المشروع",
      viewLabel: (title) => `عرض المشروع: ${title}`,
      close: "إغلاق",
      empty: "لا توجد مشاريع منشورة بعد.",
      category: { web: "ويب", mobile: "تطبيق جوال", "open-source": "مفتوح المصدر", tool: "أداة" },
      status: { live: "مباشر", wip: "قيد العمل", mvp: "نسخة أولى" },
      details: {
        problem: "المشكلة",
        solution: "الحل",
        features: "أبرز المزايا",
        learnings: "ما تعلّمته",
        live: "الموقع المباشر",
        repo: "الشيفرة المصدرية",
        gallery: "معرض الصور",
        galleryAlt: (title, index) => `${title}، صورة ${index}`,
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
      title: "المشروع الأول",
      summary: "جملة واحدة عمّا يفعله المشروع، ولمن هو موجّه.",
      year: "2026",
      tags: ["Next.js", "TypeScript"],
      sample: true,
    },
    {
      title: "المشروع الثاني",
      summary: "جملة ثانية عن كيف كان العمل مع العميل، وعن النتيجة بعد الإطلاق.",
      year: "2026",
      tags: ["React", "Supabase"],
      sample: true,
    },
    {
      title: "المشروع الثالث",
      summary: "جملة ثالثة قليلة الكلام، كثيرة الدلالة.",
      year: "2025",
      tags: ["Node.js", "PostgreSQL"],
      sample: true,
    },
    {
      title: "المشروع الرابع",
      summary: "جملة واحدة عن التصميم والحركة في هذا المشروع.",
      year: "2025",
      tags: ["تصميم", "حركة"],
      sample: true,
    },
  ],
  testimonials: [
    {
      quote: "سطر قصير ومحدّد من عميل حقيقي عن العمل والنتيجة.",
      author: "اسم العميل",
      role: "الشركة",
      sample: true,
    },
    {
      quote: "سطر ثانٍ عن شعور العمل معًا، وعن تجربة التعامل.",
      author: "اسم العميل",
      role: "الشركة",
      sample: true,
    },
    {
      quote: "سطر ثالث عن أثر ما تغيّر بعد إطلاق المنتج.",
      author: "اسم العميل",
      role: "الشركة",
      sample: true,
    },
  ],
};
