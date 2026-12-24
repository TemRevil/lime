-- The project page as a six-chapter case study (overview, problem, solution,
-- mobile, stack, screens), matching the reference structure:
--
-- * problem_image / solution_image: one screenshot inside each of those two
--   chapters. Null means the chapter is text-only.
-- * gallery becomes a jsonb list of { url, caption } objects, like
--   mobile_screens (it starts life as text[], so the column type changes).
--   Existing plain-URL entries are converted with an empty caption; the
--   dashboard then lets the owner write each caption.
-- * Talab's overview is trimmed to its opening paragraphs: the "How it is
--   built" list duplicated the Stack chapter that follows.

alter table public.projects
  add column if not exists problem_image text,
  add column if not exists solution_image text;

-- Convert gallery text[] -> jsonb objects, once (skipped when already jsonb).
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'projects'
      and column_name = 'gallery'
      and data_type = 'ARRAY'
  ) then
    alter table public.projects add column gallery_jsonb jsonb;
    update public.projects
    set gallery_jsonb = coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('url', elem, 'caption', '')
          order by ord
        )
        from unnest(gallery) with ordinality as entry(elem, ord)
      ),
      '[]'::jsonb
    );
    alter table public.projects drop column gallery;
    alter table public.projects rename column gallery_jsonb to gallery;
    alter table public.projects
      alter column gallery set default '[]'::jsonb,
      alter column gallery set not null;
  end if;
end $$;

-- Talab only: keep the overview's opening paragraphs (everything before the
-- "How it is built" heading). split_part leaves rows without the heading
-- untouched, so re-running this migration is harmless.
update public.projects
set description = split_part(description, E'\n\n## How it is built', 1)
where slug = 'talab';
