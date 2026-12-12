import { demoProfiles, addSampleBooks, initialData } from './demo-data.js';
import { authPage } from './auth-view.js';
import { coverUrl, normalizeIsbn, isbnCover, suggestCover } from './book-covers.js';
import { esc, option, input, textarea, selectField } from './form-fields.js';
import { config } from './config.js';
import { sample } from './sample.js';

// Page elements shared by the render functions.
const main = document.querySelector('#main');
const nav = document.querySelector('#nav');
const modal = document.querySelector('#modal');
const notice = document.querySelector('#notice');
document.querySelector('#year').textContent = new Date().getFullYear();

// Session and application state. Empty configuration starts the local demo.
const demo = !config.url || !config.publishableKey;
let db;
let state;
let session;
let profile;
let avatar;
let recovery = false;
let loadError;
let noticeTimer;
const catalogFilter = { search: '', category: '', sort: 'title' };
const localKey = 'folio-library-demo-v1';
const adminUsername = 'bookhub-admin';
const adminLoginId = 'bookhub-admin@bookhub.invalid';
const featuredTitles = ['The Hobbit', 'The Little Prince', 'Noli Me Tángere'];
const editions = new Map(
  sample.map((row) => [
    row[0],
    {
      author: row[1],
      cover:
        row[8] ||
        `https://covers.openlibrary.org/b/isbn/${row[7]}-M.jpg?default=false`,
    },
  ])
);
const sampleData = initialData();
state = sampleData;
const label = {
  books: 'Book',
  authors: 'Author',
  categories: 'Category',
  loans: 'Loan',
};
// Use the profile role to choose admin controls; Supabase enforces permissions.
const isAdmin = () => profile?.role === 'admin';
// Read the current page from the URL hash, defaulting to Home.
const route = () => location.hash.slice(1) || 'home';
// Change the hash to navigate using the shared hash-change handler.
const go = (name) => {
  location.hash = name;
};
// Compare IDs as strings because form values arrive as text.
const byId = (table, id) =>
  state[table].find((row) => String(row.id) === String(id));
// Resolve a related ID to its display name, with a fallback for missing records.
const nameOf = (table, id) => byId(table, id)?.name || 'Unknown';
// Restrict cover colors to hex values before inserting them into CSS.
const colorOf = (book) =>
  /^#[\da-f]{6}$/i.test(book.color) ? book.color : '#38584d';
// Calculate demo inventory locally; live counts come from the catalog query.
const available = (book) =>
  demo
    ? book.copies -
      state.loans.filter((l) => l.book_id === book.id && !l.returned_on).length
    : book.available;
// Format the current UTC date for date inputs and loan comparisons.
const today = () => new Date().toISOString().slice(0, 10);
// Use a fourteen-day checkout period for the form default.
const nextDue = () =>
  new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
// Display a profile initial when a photo is unavailable.
const initial = (name) =>
  (name || 'Reader').trim().charAt(0).toUpperCase() || 'R';

// Convert Supabase responses into data or a message the UI can display.
function result(response) {
  if (response.error) throw new Error(response.error.message);
  return response.data;
}

// Show a temporary message and restart its dismissal timer.
function notify(message, error = false) {
  notice.textContent = message;
  notice.classList.toggle('error', error);
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.hidden = true;
  }, 6500);
}

// Load the current account, catalog, and loans permitted for this session.
async function load(nextSession = session) {
  session = nextSession;
  profile = null;
  avatar = null;
  loadError = null;
  if (demo) {
    state =
      JSON.parse(localStorage.getItem(localKey) || 'null') || initialData();
    // Add new demo titles while preserving browser-local edits.
    if ((state.sampleRevision ?? 1) < 3) {
      addSampleBooks(state, sample.slice(state.sampleRevision === 2 ? 30 : 9));
      saveDemo();
    }
    profile = session ? byId('profiles', session.user.id) : null;
    avatar = profile?.avatar_path;
    return;
  }
  try {
    if (session) {
      profile = result(
        await db.from('profiles').select().eq('id', session.user.id).single()
      );
      if (profile.avatar_path) {
        const signed = await db.storage
          .from('library-avatars')
          .createSignedUrl(profile.avatar_path, 3600);
        avatar = signed.data?.signedUrl;
      }
    }
    // Guests load catalog data. Loan and profile queries depend on the signed-in role.
    const queries = [
      db.rpc('library_catalog').order('title'),
      db.from('authors').select().order('name'),
      db.from('categories').select().order('name'),
      session
        ? db.from('loans').select().order('borrowed_on', { ascending: false })
        : { data: [] },
      isAdmin()
        ? db.from('profiles').select('id,full_name').order('full_name')
        : { data: [] },
    ];
    const [books, authors, categories, loans, profiles] = (
      // Fetch independent catalog and account data in parallel.
      await Promise.all(queries)
    ).map(result);
    // The inventory RPC provides counts. Join optional cover metadata by book ID.
    const meta = await db.from('books').select('id,isbn,cover_url');
    const covers = new Map((meta.data ?? []).map(({ id, ...fields }) => [id, fields]));
    state = { books: books.map(book => ({ ...book, ...covers.get(book.id) })), authors, categories, loans, profiles };
  } catch (error) {
    state = { books: [], authors: [], categories: [], loans: [], profiles: [] };
    loadError = error.message;
  }
}

// Keep demo changes in this browser between visits.
function saveDemo() {
  localStorage.setItem(localKey, JSON.stringify(state));
}

// Match the title and author to a real edition and provide a fallback cover.
function cover(book, authors = state.authors) {
  const author = authors.find((a) => a.id === book.author_id)?.name;
  const edition = editions.get(book.title);
  const source = coverUrl(book.cover_url) || (edition && edition.author === author ? edition.cover : null);
  const image =
    source
      ? `<img class="cover-image" alt="" loading="${featuredTitles.includes(book.title) ? 'eager' : 'lazy'}" decoding="async" src="${esc(source)}">`
      : '';
  return `<div class="cover" style="--cover:${colorOf(book)}" aria-hidden="true">
    <span class="ornament">✦</span><span class="cover-title">${esc(book.title)}</span>
    <span class="cover-author">${esc(author)}</span>${image}
  </div>`;
}

// Reveal the fallback cover when an image fails to load.
document.addEventListener(
  'error',
  (event) => {
    if (event.target.classList?.contains('cover-image')) event.target.remove();
  },
  true
);

// Show account links and expose Admin to librarians.
function renderNav() {
  nav.innerHTML = `<a href="#catalog">Catalog</a>
    ${
      session
        ? `<a href="#loans">My loans</a>${isAdmin() ? '<a href="#admin-books">Admin</a>' : ''}
    <a href="#profile">Profile</a><button class="secondary" data-action="logout">Sign out</button>`
        : '<a class="button" href="#login">Sign in</a>'
    }`;
}

// Render the welcome page with the three featured books.
function landing() {
  const featured = featuredTitles.map((title) =>
    sampleData.books.find((book) => book.title === title)
  );
  return `<section class="hero"><div class="frame hero-inner"><div>
    <h1>Make time <em>for a good book.</em></h1>
    <p>Explore the collection, find your next read, and keep track of what you’ve borrowed.</p>
    <div class="actions"><a class="button light" href="#catalog">Explore catalog</a>
    ${session ? '<a href="#loans">View my loans</a>' : '<a href="#register">Create an account</a>'}</div>
    </div><div class="shelf">${featured.map((book) => cover(book, sampleData.authors)).join('')}</div></div></section>`;
}

// Render the catalog controls and initial search results.
function catalog() {
  return `<section class="frame section" id="catalog-section">
    <div class="section-head"><div><h1>Library catalog</h1>
    <p class="lead">${state.books.length} titles in the collection${demo ? ' · Sample catalog' : ''}</p></div></div>
    <div class="toolbar catalog-tools">
      <label class="search"><span class="sr-only">Search books and authors</span>
        <input id="search" type="search" placeholder="Search by title or author" value="${esc(catalogFilter.search)}">
      </label>
      <label>Category<select id="category-filter">
        <option value="">All categories</option>
        ${state.categories.map((row) => option(row.id, row.name, catalogFilter.category)).join('')}
      </select></label>
      <label>Sort by<select id="catalog-sort">
        ${[
          ['title', 'Title A–Z'],
          ['title-desc', 'Title Z–A'],
          ['author', 'Author A–Z'],
          ['year', 'Newest publication'],
          ['availability', 'Most available'],
        ]
          .map(([value, name]) => option(value, name, catalogFilter.sort))
          .join('')}
      </select></label>
    </div>
    <div id="book-results" aria-live="polite">${bookResults()}</div></section>`;
}

// Filter and sort the catalog, then show book cards and availability.
function bookResults() {
  if (loadError) return `<p class="empty error-text">${esc(loadError)}</p>`;
  // Match the search against both the title and author, ignoring case.
  const search = catalogFilter.search.toLowerCase().trim();
  const books = state.books.filter((book) => {
    const matches = `${book.title} ${nameOf('authors', book.author_id)}`
      .toLowerCase()
      .includes(search);
    return (
      matches &&
      (!catalogFilter.category ||
        String(book.category_id) === catalogFilter.category)
    );
  });
  // Sort the filtered list without changing the original catalog data.
  books.sort((a, b) => {
    switch (catalogFilter.sort) {
      case 'title-desc':
        return b.title.localeCompare(a.title);
      case 'author':
        return nameOf('authors', a.author_id).localeCompare(
          nameOf('authors', b.author_id)
        );
      case 'year':
        return (b.published_year || 0) - (a.published_year || 0);
      case 'availability':
        return available(b) - available(a);
      default:
        return a.title.localeCompare(b.title);
    }
  });
  if (!books.length) return '<p class="empty">No books match your search.</p>';
  return `<div class="grid">${books
    .map(
      (book) => `<article class="card">
    <div class="cover-zone" style="--cover:${colorOf(book)}">${cover(book)}</div>
    <div class="card-body"><span class="category">${esc(nameOf('categories', book.category_id))}</span>
      <h3>${esc(book.title)}</h3><p class="muted">${esc(nameOf('authors', book.author_id))}${book.published_year ? ` · ${book.published_year}` : ''}</p>
      <div class="actions"><span class="tag ${available(book) ? '' : 'unavailable'}">${available(book) ? `${available(book)} available` : 'Checked out'}</span>
      <button type="button" class="secondary" data-action="details" data-id="${book.id}">Details</button></div>
    </div></article>`
    )
    .join('')}</div>`;
}

// Show the current profile and its editable fields.
function profilePage() {
  if (!profile)
    return `<section class="frame section"><p class="empty">${esc(loadError || 'Profile unavailable.')}</p></section>`;
  return `<section class="frame section"><div class="section-head"><div><h1>My profile</h1>
    <p class="lead">${isAdmin() ? 'Administrator' : 'Library member'}${session.user.email ? ` · ${esc(session.user.email)}` : ''}</p></div></div>
    <div class="panel profile">
      ${avatar ? `<img class="avatar" src="${esc(avatar)}" alt="Profile picture">` : `<div class="avatar" aria-hidden="true">${esc(initial(profile.full_name))}</div>`}
      <form data-form="profile" class="form">
        <label>Full name<input name="full_name" required maxlength="120" value="${esc(profile.full_name)}"></label>
        <label>About me<textarea name="bio" maxlength="1000">${esc(profile.bio)}</textarea></label>
        <label>Profile picture<input name="avatar" type="file" accept="image/jpeg,image/png,image/webp"></label>
        <div class="actions"><button class="primary">Save profile</button><a class="link" href="#password">Change password</a></div>
        <p class="error-text" role="alert" hidden></p>
      </form></div></section>`;
}

// Admin and member tables share these column definitions.
const tableLayouts = {
  books: [
    ['Title', (b) => b.title],
    ['Author', (b) => nameOf('authors', b.author_id)],
    ['Category', (b) => nameOf('categories', b.category_id)],
    ['Copies', (b) => b.copies],
  ],
  authors: [
    ['Name', (r) => r.name],
    ['Biography', (r) => r.bio],
  ],
  categories: [
    ['Name', (r) => r.name],
    ['Description', (r) => r.description],
  ],
  loans: [
    ['Book', (r) => byId('books', r.book_id)?.title || 'Unknown book'],
    ['Member', (r) => byId('profiles', r.member_id)?.full_name || r.member_id],
    ['Borrowed', (r) => r.borrowed_on],
    ['Due', (r) => r.due_on],
  ],
};

let tableSort = {};
// Derive the status from the return and due dates.
function loanStatus(loan) {
  if (loan.returned_on) return `Returned ${loan.returned_on}`;
  return loan.due_on < today() ? 'Overdue' : 'On loan';
}

// Build a sortable records table with actions available to the current role.
function table(tableName, admin = false) {
  const columns = tableLayouts[tableName].filter(
    ([title]) => title !== 'Member' || admin
  );
  const key = admin ? `admin-${tableName}` : 'my-loans';
  const { index = 0, descending = false } = tableSort[key] || {};
  const rows = state[tableName].filter(
    (r) => tableName !== 'loans' || admin || r.member_id === session.user.id
  );
  if (!rows.length)
    return `<p class="empty">${loadError ? esc(loadError) : 'No records yet.'}</p>`;
  rows.sort((a, b) => {
    const left = columns[index][1](a);
    const right = columns[index][1](b);
    const comparison =
      typeof left === 'number'
        ? left - right
        : String(left ?? '').localeCompare(String(right ?? ''));
    return descending ? -comparison : comparison;
  });
  return `<div class="table-wrap"><table><thead><tr>
    ${columns
      .map(
        (
          [title],
          i
        ) => `<th scope="col"${i === index ? ` aria-sort="${descending ? 'descending' : 'ascending'}"` : ''}>
    <button class="link" data-action="sort" data-id="${i}" data-table="${key}">${title}</button></th>`
      )
      .join('')}
    ${tableName === 'loans' ? '<th scope="col">Status</th>' : ''}<th scope="col">Actions</th></tr></thead><tbody>
    ${rows
      .map(
        (
          r
        ) => `<tr>${columns.map(([, getter]) => `<td>${esc(getter(r) ?? '')}</td>`).join('')}
    ${tableName === 'loans' ? `<td><span class="tag ${loanStatus(r) === 'Overdue' ? 'unavailable' : ''}">${loanStatus(r)}</span></td>` : ''}
    <td><div class="actions">
    ${tableName === 'loans' && !r.returned_on ? `<button class="secondary" data-action="return" data-id="${r.id}">Return</button>` : ''}
    ${
      admin
        ? `<button class="secondary" data-action="edit" data-table="${tableName}" data-id="${r.id}">Edit</button>
    <button class="secondary danger" data-action="delete" data-table="${tableName}" data-id="${r.id}">Delete</button>`
        : ''
    }
    ${!admin && r.returned_on ? '—' : ''}</div></td></tr>`
      )
      .join('')}</tbody></table></div>`;
}

// Render management tabs and actions for the selected record type.
function adminPage(tableName) {
  return `<section class="frame section"><div class="section-head"><div><h1>Library administration</h1>
    <p class="lead">Manage the collection and borrowing records.${demo ? ' Demo changes are stored in this browser.' : ''}</p></div></div>
    <div class="toolbar"><nav class="tabs" aria-label="Administration sections">${Object.keys(
      label
    )
      .map(
        (t) =>
          `<a class="button ${t === tableName ? '' : 'secondary'}" href="#admin-${t}"${t === tableName ? ' aria-current="page"' : ''}>${tableTitle(t)}</a>`
      )
      .join('')}</nav>
      <button class="secondary" data-action="edit" data-table="${tableName}">Add ${label[tableName].toLowerCase()}</button></div>
    ${table(tableName, true)}</section>`;

}

// Turn a table name into a human-readable admin tab label.
function tableTitle(name) {
  return name === 'loans'
    ? 'Borrowing records'
    : name[0].toUpperCase() + name.slice(1);
}

// Choose the page from the URL hash and enforce sign-in and role requirements.
function render() {
  renderNav();
  const name = route();
  if (recovery && name !== 'password') {
    go('password');
    return;
  }
  if (['login', 'register', 'forgot', 'password'].includes(name))
    main.innerHTML = authPage(name, { demo, session });
  else if (name === 'catalog') main.innerHTML = catalog();
  else if (name === 'profile' && session) main.innerHTML = profilePage();
  else if (name === 'loans' && session)
    main.innerHTML = `<section class="frame section"><h1>My loans</h1><p class="lead">Track due dates and return borrowed books.</p>${table('loans')}</section>`;
  else if (
    name.startsWith('admin-') &&
    isAdmin() &&
    Object.hasOwn(label, name.slice(6))
  )
    main.innerHTML = adminPage(name.slice(6));
  else if (
    !session &&
    (['loans', 'profile'].includes(name) || name.startsWith('admin-'))
  )
    go('login');
  else main.innerHTML = landing();
}

// Open or update the reusable modal and its accessible heading.
function dialog(title, contents) {
  modal.innerHTML = `<div class="dialog-head"><h2 id="modal-title">${esc(title)}</h2>
    <button class="close" type="button" data-action="close" aria-label="Close dialog">×</button></div>${contents}`;
  if (!modal.open) modal.showModal();
}
// Show a book's inventory and the borrowing action available to the reader.
function details(book) {
  const alreadyBorrowed = state.loans.some(
    (r) =>
      r.book_id === book.id &&
      r.member_id === session?.user.id &&
      !r.returned_on
  );
  dialog(
    book.title,
    `<p class="muted">${esc(nameOf('authors', book.author_id))} · ${esc(nameOf('categories', book.category_id))}${book.published_year ? ` · ${book.published_year}` : ''}</p>
    <p>${esc(book.description || 'No description available.')}</p>
    <p><strong>${available(book)} of ${book.copies}</strong> copies available</p>
    ${
      session
        ? `<button class="primary" data-action="borrow" data-id="${book.id}" ${!available(book) || alreadyBorrowed ? 'disabled' : ''}>${alreadyBorrowed ? 'Already borrowed' : 'Borrow for 14 days'}</button>`
        : '<a class="button" data-action="close-on-navigation" href="#login">Sign in to borrow</a>'
    }`
  );
}
// Choose the fields for creating or editing a library record.
function editForm(name, id) {
  const row = byId(name, id) || {};
  let fields;
  switch (name) {
    case 'books':
      fields =
        input('title', 'Title', row.title, 'required maxlength="250"') +
        selectField(
          'author_id',
          'Author',
          state.authors,
          row.author_id,
          (r) => r.name
        ) +
        selectField(
          'category_id',
          'Category',
          state.categories,
          row.category_id,
          (r) => r.name
        ) +
        input(
          'published_year',
          'Publication year',
          row.published_year,
          'type="number" min="1" max="9999"'
        ) +
        input(
          'copies',
          'Total copies',
          row.copies ?? 1,
          'type="number" min="0" max="2147483647" required'
        ) +
        input('isbn', 'ISBN (optional)', row.isbn, 'maxlength="25"') +
        input('cover_url', 'Cover image URL (optional)', row.cover_url, 'type="url" maxlength="2048"') +
        '<div class="actions"><button type="button" class="secondary" data-action="find-cover">Find cover</button></div><div data-cover-suggestion aria-live="polite"></div>' +
        input('color', 'Cover color', row.color || '#38584d', 'type="color"') +
        textarea('description', 'Description', row.description);
      break;
    case 'authors':
      fields =
        input('name', 'Name', row.name, 'required maxlength="200"') +
        textarea('bio', 'Biography', row.bio);
      break;
    case 'categories':
      fields =
        input('name', 'Name', row.name, 'required maxlength="200"') +
        textarea('description', 'Description', row.description);
      break;
    case 'loans':
      fields =
        (id
          ? `<p>Book <strong>${esc(byId('books', row.book_id)?.title)}</strong></p>`
          : selectField(
              'book_id',
              'Book',
              state.books,
              row.book_id,
              (r) => r.title
            )) +
        selectField(
          'member_id',
          'Member',
          state.profiles,
          row.member_id,
          (r) => r.full_name || r.id
        ) +
        input(
          'borrowed_on',
          'Borrowed on',
          row.borrowed_on || today(),
          'type="date" required'
        ) +
        input(
          'due_on',
          'Due on',
          row.due_on || nextDue(),
          'type="date" required'
        ) +
        input(
          'returned_on',
          'Returned on (optional)',
          row.returned_on,
          'type="date" aria-describedby="loan-return-hint"'
        ) +
        '<p class="muted" id="loan-return-hint">Leave blank if the book is still on loan.</p>';
      break;
  }
  dialog(
    `${id ? 'Edit' : 'Add'} ${label[name].toLowerCase()}`,
    `<form class="form" data-form="record" data-table="${name}" data-id="${esc(id)}">
    ${fields}<button class="primary">Save ${label[name].toLowerCase()}</button><p class="error-text" role="alert" hidden></p></form>`
  );
}

// Mirror database checks for demo records stored in the browser.
function validateDemo(name, row, id) {
  const unique = name === 'books' ? 'title' : 'name';
  if (name !== 'loans' && !row[unique]) throw new Error(`Enter a ${unique}.`);
  if (
    name !== 'loans' &&
    state[name].some(
      (other) => other.id !== id && other[unique] === row[unique]
    )
  )
    throw new Error('This record already exists.');
  if (
    name === 'books' &&
    row.copies <
      state.loans.filter((l) => l.book_id === id && !l.returned_on).length
  ) {
    throw new Error(
      'Copy count cannot be lower than the number currently borrowed.'
    );
  }
  if (name !== 'loans') return;
  if (!row.returned_on) {
    const active = state.loans.filter(
      (l) => l.id !== id && l.book_id === row.book_id && !l.returned_on
    );
    if (active.some((l) => l.member_id === row.member_id))
      throw new Error('This reader has already borrowed the book.');
    if (active.length >= byId('books', row.book_id).copies)
      throw new Error('No copies are available.');
  }
}

// Reject due dates or return dates earlier than the borrowing date.
function validateLoanDates(loan) {
  if (loan.due_on < loan.borrowed_on) {
    throw new Error('Due on must be on or after Borrowed on.');
  }
  if (loan.returned_on && loan.returned_on < loan.borrowed_on) {
    throw new Error(
      'Returned on must be on or after Borrowed on. Leave it blank if the book is still on loan.'
    );
  }
}

// Validate and save new or edited records in Supabase or demo storage.
// An existing record ID selects an update. Otherwise the form creates a record.
async function mutate(name, values, id) {
  // Check the complete loan, including fields carried over from an existing record.
  if (name === 'loans') validateLoanDates({ ...byId('loans', id), ...values });
  if (!demo) {
    const table = db.from(name);
    result(
      await (id
        ? table.update(values).eq('id', id).select('id').single()
        : table.insert(values).select('id').single())
    );
    return;
  }
  const numericId = Number(id);
  const row = { ...byId(name, numericId), ...values };
  validateDemo(name, row, numericId);
  if (id) Object.assign(byId(name, id), values);
  else
    state[name].push({
      ...values,
      id: Math.max(0, ...state[name].map((r) => r.id)) + 1,
    });
  saveDemo();
}

// Delete a record while respecting its relationships with other records.
async function remove(name, id) {
  if (!demo) {
    result(await db.from(name).delete().eq('id', id).select('id').single());
    return;
  }
  const references = {
    books: state.loans.some((l) => l.book_id === id),
    authors: state.books.some((b) => b.author_id === id),
    categories: state.books.some((b) => b.category_id === id),
  };
  if (references[name])
    throw new Error(
      'This record is linked to other records and cannot be deleted.'
    );
  state[name] = state[name].filter((row) => row.id !== id);
  saveDemo();
}

// Check out a book for the signed-in user.
// The database checks inventory and creates the loan in the same operation.
async function borrow(id) {
  if (demo)
    await mutate('loans', {
      book_id: id,
      member_id: session.user.id,
      borrowed_on: today(),
      due_on: nextDue(),
      returned_on: null,
    });
  else result(await db.rpc('borrow_library_book', { target_book: id }));
}

// Mark a loan returned through the database or demo store.
async function returnBook(id) {
  if (demo) {
    const row = byId('loans', id);
    if (!row || row.returned_on || row.borrowed_on > today())
      throw new Error('No active loan can be returned.');
    await mutate('loans', { returned_on: today() }, id);
  } else result(await db.rpc('return_library_book', { target_loan: id }));
}

// Reload current data and render the resulting view.
async function refresh(nextSession = session) {
  await load(nextSession);
  render();
  if (loadError) notify(loadError, true);
}

// Send account-email links back to the current site without the page hash.
const redirect = () => new URL(location.pathname, location.origin).href;

// Handle password-based sign-in, registration, and password recovery.
async function accountAction(name, values) {
  const { email, password, confirm_password, full_name } = values;
  if (confirm_password !== undefined && password !== confirm_password)
    throw new Error('The passwords do not match.');
  switch (name) {
    case 'login': {
      const login = email.trim();
      const identifier =
        login.toLowerCase() === adminUsername ? adminLoginId : login;
      const data = result(
        await db.auth.signInWithPassword({ email: identifier, password })
      );
      await refresh(data.session);
      go('catalog');
      break;
    }
    case 'register': {
      if (!full_name.trim()) throw new Error('Enter your full name.');
      const data = result(
        await db.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: full_name.trim() },
            emailRedirectTo: redirect(),
          },
        })
      );
      if (data.session) {
        await refresh(data.session);
        go('catalog');
      } else {
        notify('Check your email to confirm your account.');
        go('login');
      }
      break;
    }
    case 'forgot':
      result(
        await db.auth.resetPasswordForEmail(email, { redirectTo: redirect() })
      );
      notify(
        'If an account exists for that email, you’ll receive a reset link.'
      );
      go('login');
      break;
    case 'password':
      result(await db.auth.updateUser({ password }));
      if (recovery) sessionStorage.removeItem('folio-recovery');
      recovery = false;
      notify('Password updated.');
      go('profile');
      break;
  }
}

// Validate profile fields and store the optional image in the account's storage folder.
async function saveProfile({ full_name, bio, avatar: file }) {
  const values = { full_name: full_name.trim(), bio: bio.trim() };
  if (!values.full_name) throw new Error('Enter your full name.');
  if (file.size) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
      throw new Error('Choose a JPEG, PNG, or WebP image.');
    if (file.size > (demo ? 1048576 : 5242880))
      throw new Error(`Choose a picture under ${demo ? 1 : 5} MB.`);
    if (demo) {
      values.avatar_path = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () =>
          reject(new Error('The picture could not be read.'));
        reader.readAsDataURL(file);
      });
    } else {
      values.avatar_path = `${session.user.id}/avatar`;
      result(
        await db.storage
          .from('library-avatars')
          .upload(values.avatar_path, file, {
            upsert: true,
            contentType: file.type,
            cacheControl: '0',
          })
      );
    }
  }
  if (demo) {
    Object.assign(profile, values);
    saveDemo();
  } else
    result(
      await db
        .from('profiles')
        .update(values)
        .eq('id', session.user.id)
        .select('id')
        .single()
    );
  await refresh();
  notify('Profile saved.');
}

// Delegate form events because rendering replaces the form elements.
document.addEventListener('submit', async (event) => {
  const form = event.target;
  const name = form.dataset.form;
  if (!name) return;
  event.preventDefault();
  const button = form.querySelector('button.primary');
  const errorText = form.querySelector('.error-text');
  const values = Object.fromEntries(new FormData(form));
  const { table: tableName, id } = form.dataset;
  button.disabled = true;
  errorText.hidden = true;
  try {
    if (name === 'profile') await saveProfile(values);
    else if (name === 'record' && isAdmin()) {
      for (const key of Object.keys(values)) {
        values[key] = values[key].trim();
        if (
          [
            'author_id',
            'category_id',
            'book_id',
            'copies',
            'published_year',
          ].includes(key)
        ) {
          values[key] = values[key] === '' ? null : Number(values[key]);
        }
      }
      if (tableName === 'loans' && !values.returned_on)
        values.returned_on = null;
      if (tableName === 'books') {
        values.isbn = normalizeIsbn(values.isbn);
        if (values.cover_url && !coverUrl(values.cover_url)) {
          throw new Error('Enter an HTTPS cover image URL.');
        }
        values.cover_url = coverUrl(values.cover_url) || (values.isbn ? isbnCover(values.isbn) : null);
      }
      await mutate(tableName, values, id);
      modal.close();
      await refresh();
      notify(`${label[tableName]} saved.`);
    } else if (!demo) await accountAction(name, values);
  } catch (error) {
    errorText.textContent = error.message;
    errorText.hidden = false;
  } finally {
    button.disabled = false;
  }
});

// Dispatch buttons by their data-action value.
document.addEventListener('click', async (event) => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, id, table: tableName } = control.dataset;
  control.disabled = true;
  try {
    // Map each button action to the corresponding application operation.
    switch (action) {
      case 'find-cover':
        if (isAdmin()) { try { await suggestCover(control.form, nameOf('authors', control.form.elements.author_id.value)); } catch (error) { control.form.querySelector('[data-cover-suggestion]').textContent = error.message; } }
        break;
      case 'use-cover': {
        const form = control.form;
        form.elements.cover_url.value = control.dataset.url;
        form.querySelector('[data-cover-suggestion]').textContent = 'Cover selected. Save the book to keep it.';
        break;
      }
      case 'eye': {
        const field = control.previousElementSibling;
        const show = field.type === 'password';
        field.type = show ? 'text' : 'password';
        control.setAttribute('aria-pressed', String(show));
        control.setAttribute(
          'aria-label',
          show ? 'Hide password' : 'Show password'
        );
        break;
      }
      case 'logout':
        if (demo) sessionStorage.removeItem('folio-demo-role');
        else result(await db.auth.signOut());
        recovery = false;
        sessionStorage.removeItem('folio-recovery');
        await refresh(null);
        go('home');
        break;
      case 'demo':
        if (!demo || !demoProfiles.some((r) => r.id === id)) break;
        sessionStorage.setItem('folio-demo-role', id);
        await refresh({ user: { id } });
        go(id === 'admin' ? 'admin-books' : 'catalog');
        break;
      case 'sort': {
        const prior = tableSort[tableName];
        tableSort[tableName] = {
          index: Number(id),
          descending: prior?.index === Number(id) && !prior.descending,
        };
        render();
        document
          .querySelector(
            `[data-action="sort"][data-id="${id}"][data-table="${tableName}"]`
          )
          ?.focus();
        break;
      }
      case 'details':
        details(byId('books', id));
        break;
      case 'close':
      case 'close-on-navigation':
        modal.close();
        break;
      case 'edit':
        if (isAdmin()) editForm(tableName, id);
        break;
      case 'delete':
        if (isAdmin())
          dialog(
            `Delete ${label[tableName].toLowerCase()}?`,
            `<p>This permanently removes the record.</p><div class="actions"><button class="secondary" data-action="close">Cancel</button>
          <button class="secondary danger" data-action="confirm-delete" data-table="${tableName}" data-id="${id}">Delete</button></div>`
          );
        break;
      case 'confirm-delete':
        if (!isAdmin()) break;
        await remove(tableName, Number(id));
        modal.close();
        await refresh();
        notify(`${label[tableName]} deleted.`);
        break;
      case 'borrow':
        await borrow(Number(id));
        modal.close();
        await refresh();
        notify('Book borrowed. Find the due date in My loans.');
        break;
      case 'return':
        await returnBook(Number(id));
        await refresh();
        notify('Book returned.');
        break;
    }
  } catch (error) {
    if (modal.open) {
      let errorText = modal.querySelector('.error-text');
      if (!errorText) {
        errorText = document.createElement('p');
        errorText.className = 'error-text';
        errorText.setAttribute('role', 'alert');
        modal.append(errorText);
      }
      errorText.textContent = error.message;
    } else notify(error.message, true);
  } finally {
    control.disabled = false;
  }
});

// Refresh only the filtered results while the user types or changes a filter.
function filterResults(event) {
  const field = {
    search: 'search',
    'category-filter': 'category',
    'catalog-sort': 'sort',
  }[event.target.id];
  if (!field) return;
  catalogFilter[field] = event.target.value;
  document.querySelector('#book-results').innerHTML = bookResults();
}
document.addEventListener('input', filterResults);
window.addEventListener('hashchange', () => {
  if (modal.open) modal.close();
  render();
  window.scrollTo(0, 0);
});

// Start the app and restore the demo or Supabase session.
try {
  if (demo) {
    const id = sessionStorage.getItem('folio-demo-role');
    await refresh(id ? { user: { id } } : null);
  } else {
    // Route users who open an email recovery link to the password change screen.
    const resetLink =
      new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery';
    const { createClient } = await import(
      'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.102.0/+esm'
    );
    db = createClient(config.url, config.publishableKey);
    db.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        sessionStorage.setItem('folio-recovery', '1');
        recovery = true;
        go('password');
        setTimeout(() => refresh(nextSession), 0);
      } else if (event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') {
        setTimeout(() => refresh(nextSession), 0);
      }
    });
    const data = result(await db.auth.getSession());
    recovery = Boolean(
      data.session && (resetLink || sessionStorage.getItem('folio-recovery'))
    );
    if (recovery) go('password');
    await refresh(data.session);
  }
} catch (error) {
  main.innerHTML = `<section class="frame section"><p class="empty error-text">${esc(error.message)}</p></section>`;
}
