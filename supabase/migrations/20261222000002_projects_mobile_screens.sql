-- Phone screenshots for the project page's "In your pocket" strip: a JSON list
-- of { url, caption }.
--
-- Optional: an empty list means the owner has no phone shots yet, and the page
-- leaves the section out. The public read policy already covers every column
-- of a published row, so no policy change is needed.

alter table public.projects
  add column if not exists mobile_screens jsonb not null default '[]'::jsonb;
