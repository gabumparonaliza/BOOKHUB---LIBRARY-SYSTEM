-- Create the catalog, loans, profiles, access policies, and avatar storage.
begin;

-- Store accounts, catalog records, and their loan history.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  bio text not null default '',
  avatar_path text,
  role text not null default 'member' check (role in ('member','admin'))
);
create table public.authors (
  id bigint generated always as identity primary key,
  name text not null unique check (btrim(name) <> ''),
  bio text not null default ''
);
create table public.categories (
  id bigint generated always as identity primary key,
  name text not null unique check (btrim(name) <> ''),
  description text not null default ''
);
-- Reference existing authors and categories so catalog records stay linked.
create table public.books (
  id bigint generated always as identity primary key,
  title text not null unique check (btrim(title) <> ''),
  author_id bigint not null references public.authors,
  category_id bigint not null references public.categories,
  published_year integer check (published_year between 1 and 9999),
  copies integer not null default 1 check (copies >= 0),
  description text not null default '',
  color text not null default '#38584d' check (color ~ '^#[0-9a-fA-F]{6}$')
);
-- Link a member and book and reject inconsistent loan dates.
create table public.loans (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.books,
  member_id uuid not null references public.profiles,
  borrowed_on date not null default current_date,
  due_on date not null default (current_date + 14),
  returned_on date,
  check (due_on >= borrowed_on),
  check (returned_on >= borrowed_on)
);
create index loans_book_active on public.loans(book_id) where returned_on is null;
create index loans_member on public.loans(member_id);
-- Keep only one open checkout per member and book.
create unique index loans_one_active_per_member_book on public.loans(member_id, book_id) where returned_on is null;

-- Create a profile automatically after Supabase Auth creates an account.
create function public.create_library_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id,full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end;
$$;
create trigger new_library_profile after insert on auth.users
for each row execute function public.create_library_profile();
insert into public.profiles(id, full_name)
select id, coalesce(raw_user_meta_data->>'full_name','') from auth.users on conflict do nothing;

-- Read the current user role inside the database for access policies.
create function public.library_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

-- A row write serializes inventory checks with other loan changes and copy edits.
create function public.check_library_loan() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare capacity integer;
begin
  if tg_op = 'UPDATE' and new.book_id <> old.book_id then
    raise exception 'The book on an existing loan cannot be changed';
  end if;
  if new.returned_on is null then
    update public.books set copies = copies where id = new.book_id returning copies into capacity;
    if (select count(*) from public.loans where book_id = new.book_id and returned_on is null
      and id is distinct from new.id) >= capacity then
      raise exception 'No copies are available';
    end if;
  end if;
  return new;
end;
$$;
create trigger check_loan_capacity before insert or update on public.loans
for each row execute function public.check_library_loan();

-- Prevent inventory edits from reducing stock below the number already loaned.
create function public.check_library_copies() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.copies < old.copies and new.copies <
    (select count(*) from public.loans where book_id = old.id and returned_on is null) then
    raise exception 'Copy count cannot be lower than the number currently borrowed';
  end if;
  return new;
end;
$$;
create trigger check_book_copies before update of copies on public.books
for each row execute function public.check_library_copies();

-- Return public inventory totals without exposing individual loans.
create function public.library_catalog() returns table (
  id bigint, title text, author_id bigint, category_id bigint, published_year integer,
  copies integer, description text, color text, available integer
)
language sql stable security definer set search_path = ''
as $$
  select b.id,b.title,b.author_id,b.category_id,b.published_year,b.copies,b.description,b.color,
    b.copies - (select count(*)::integer from public.loans l where l.book_id=b.id and l.returned_on is null)
  from public.books b
$$;

-- Create a loan for the signed-in member using the database default dates.
create function public.borrow_library_book(target_book bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign in to borrow books'; end if;
  insert into public.loans(book_id, member_id) values (target_book,auth.uid());
end;
$$;

-- Record a return for an eligible open loan and enforce ownership or admin access.
create function public.return_library_book(target_loan bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.loans set returned_on = current_date where id = target_loan and returned_on is null
    and (member_id = auth.uid() or public.library_admin()) and borrowed_on <= current_date;
  if not found then raise exception 'No active loan can be returned'; end if;
end;
$$;

-- Enforce table access in the database for each application role.
alter table public.books enable row level security;
alter table public.authors enable row level security;
alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.loans enable row level security;

revoke all on public.books,public.authors,public.categories,public.profiles,public.loans from anon,authenticated;
grant select on public.books,public.authors,public.categories to anon,authenticated;
grant insert,update,delete on public.books,public.authors,public.categories,public.loans to authenticated;
grant select on public.profiles,public.loans to authenticated;
grant update(full_name,bio,avatar_path) on public.profiles to authenticated;
do $$
declare t text;
begin
  foreach t in array array['books','authors','categories'] loop
    execute format('create policy catalog_read on public.%I for select to anon, authenticated using (true)',t);
    execute format('create policy admin_catalog on public.%I for all to authenticated using (public.library_admin()) with check (public.library_admin())',t);
  end loop;
end;
$$;
create policy profile_read on public.profiles for select to authenticated using (id=auth.uid() or public.library_admin());
-- Users can edit their own profiles. Column grants prevent role changes here.
create policy profile_update on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
-- Members can see their own loans. Librarians can view every loan.
create policy loan_read on public.loans for select to authenticated using (member_id=auth.uid() or public.library_admin());
-- Librarians can edit loan rows directly. Members borrow and return through database functions.
create policy admin_loans on public.loans for all to authenticated using (public.library_admin()) with check (public.library_admin());

-- Remove default execution access before granting only the functions each role needs.
revoke execute on function public.create_library_profile(),public.check_library_loan(),public.check_library_copies(),public.library_admin(),public.library_catalog(),public.borrow_library_book(bigint),public.return_library_book(bigint) from public,anon,authenticated;
grant execute on function public.library_catalog() to anon,authenticated;
grant execute on function public.library_admin(),public.borrow_library_book(bigint),public.return_library_book(bigint) to authenticated;

-- Keep avatar files private and limit access to each account folder.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('library-avatars','library-avatars',false,5242880,array['image/jpeg','image/png','image/webp']);
-- The first storage folder must match the ID of the signed-in account.
create policy avatar_read on storage.objects for select to authenticated using (bucket_id='library-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy avatar_insert on storage.objects for insert to authenticated with check (bucket_id='library-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy avatar_update on storage.objects for update to authenticated using (bucket_id='library-avatars' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='library-avatars' and (storage.foldername(name))[1]=auth.uid()::text);

commit;
