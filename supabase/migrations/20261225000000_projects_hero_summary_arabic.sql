-- Hero summary, hero phone screenshot, and Arabic counterparts for the
-- project page's text fields (the page rebuild after the reference layout):
--
-- * summary: the one-or-two-sentence standfirst under the title/tagline,
--   distinct from the longer overview (`description`) and the one-line
--   `tagline`. Empty hides it.
-- * hero_phone_image: one phone screenshot overlapping the cover. Null
--   leaves the cover on its own. Images are shared between languages.
-- * *_ar columns: the Arabic copy of every translatable text field. Blank
--   means "fall back to the English text" on /ar/projects/<slug>, so a row
--   stays publishable in English alone.
-- * Gallery/mobile captions gain their Arabic line inside the existing
--   jsonb objects as an optional `caption_ar` key ({ url, caption,
--   caption_ar }) — no column change needed, and rows written before this
--   still read as caption-only.

alter table public.projects
  add column if not exists summary text not null default '',
  add column if not exists hero_phone_image text,
  add column if not exists title_ar text not null default '',
  add column if not exists tagline_ar text not null default '',
  add column if not exists summary_ar text not null default '',
  add column if not exists description_ar text not null default '',
  add column if not exists problem_ar text not null default '',
  add column if not exists solution_ar text not null default '',
  add column if not exists features_ar text[] not null default '{}',
  add column if not exists result_ar text not null default '';
