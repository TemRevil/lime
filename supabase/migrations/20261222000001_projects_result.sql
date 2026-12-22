-- A short "what changed" line per project, shown on the project page as "The result".
--
-- Optional: an empty string means the owner has not written one yet, and the
-- page simply leaves the section out. The public read policy already covers
-- every column of a published row, so no policy change is needed.

alter table public.projects
  add column if not exists result text not null default '';
