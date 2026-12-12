# BookHub

A browser-based library management system with Supabase PostgreSQL, Auth, and Storage. Readers can search and sort the catalog, borrow and return books, and update their profiles. Administrators can add, view, edit, sort, and delete books, authors, categories, and borrowing records.

## Run locally

From this folder, run `node serve.mjs` and open http://localhost:4173. Node.js is the only local runtime dependency. This release points to the BookHub Supabase project and its shared catalog. To preview with browser-local sample data, clear both values in `dist/config.js`.

## Source guide

| File | What it does |
| --- | --- |
| `dist/index.html` | Sets up the page shell, navigation, notifications, and dialog container. |
| `dist/style.css` | Defines the theme, responsive layouts, catalog cards, and cover animation. |
| `dist/app.js` | Loads data, renders pages, and handles sign-in, profiles, catalog management, and loans. |
| `dist/config.js` | Connects the frontend to Supabase with a browser publishable key. |
| `dist/sample.js` | Provides demo catalog data and maps edition covers to titles. |
| `serve.mjs` | Serves the site locally for development and testing. |
| `supabase/schema.sql` | Creates the database tables, borrowing functions, access policies, and avatar bucket. |
| `supabase/seed.sql` and `supabase/seed-series.sql` | Populate the catalog and its related authors and categories. |

## Connect another Supabase project

1. Create or open a Supabase project. In its SQL Editor, run `supabase/schema.sql` once, then run `supabase/seed.sql` and `supabase/seed-series.sql` to add the catalog. For an existing BookHub database, run only the seed files you need.
2. Set `url` and `publishableKey` in `dist/config.js` to the project URL and browser publishable key. Keep secret and service-role keys out of the frontend.
3. In Supabase Authentication URL Configuration, set the Site URL to the application's public URL, or `http://localhost:4173` for local use. Add each app address, including its root slash, to the redirect allow list for signup and password recovery.
4. Register and confirm a regular account. To assign the first administrator, run this statement in the project's SQL Editor with that account's email.

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'librarian@example.com');
   ```

5. Sign out and sign in again. The **Admin** link opens the catalog and loan management screens. Sign up as a second reader to test role permissions. For production email delivery, configure custom SMTP in Supabase Auth.

## Data rules

### Username sign-in for the administrator

In Supabase Authentication → Users, create a confirmed user with the internal sign-in identifier `bookhub-admin@bookhub.invalid` and a password you choose. Copy the new user's ID, then run the following in the SQL Editor, replacing the placeholder with that ID.

```sql
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id
  and u.id = 'NEW_ADMIN_USER_ID'::uuid
  and u.email = 'bookhub-admin@bookhub.invalid'
  and u.email_confirmed_at is not null
returning p.id, p.role;
```

Sign in to BookHub with `bookhub-admin`. Supabase uses the internal identifier for password authentication. The reserved address has no inbox. Use Change password while signed in, or reset access through the Supabase dashboard if necessary.

Borrowing defaults to 14 days. A reader can hold one active loan per title. The database enforces inventory limits and preserves references to borrowing history. When a title has borrowing history, set its copy count to zero once all copies have been returned. Delete unused authors and categories after removing or reassigning their books.

Profile images are stored in a private bucket. This app accepts JPEG, PNG, and WebP files up to 5 MB in Supabase mode and 1 MB in browser demo mode.

See the [Supabase password authentication guide](https://supabase.com/docs/guides/auth/passwords) for email confirmation and recovery configuration.
`n
For cover lookup on a new or existing database, run supabase/add-book-covers.sql after the schema. In Add book or Edit book, enter an ISBN or click Find cover to search by title and author. A direct HTTPS image URL also works.

### JavaScript modules

- app.js coordinates the pages, Supabase, and user actions.
- auth-view.js renders the sign-in and password forms.
- book-covers.js handles ISBN and title/author lookups.
- demo-data.js prepares sample data for offline demo mode.
- form-fields.js builds shared form controls and escapes HTML values.
