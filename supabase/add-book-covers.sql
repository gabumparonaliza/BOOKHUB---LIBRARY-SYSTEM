-- Store optional identifiers and images for books added through the admin form.
alter table public.books
  add column if not exists isbn text check (isbn ~ '^([0-9]{9}[0-9X]|[0-9]{13})$'),
  add column if not exists cover_url text check (length(cover_url) <= 2048 and cover_url like 'https://%');
