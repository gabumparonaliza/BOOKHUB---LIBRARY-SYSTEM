// Accept HTTPS images and keep the existing text cover when an image fails.
function coverUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

// Remove separators and check the shape of a 10- or 13-character ISBN.
function normalizeIsbn(value) {
  const isbn = (value || '').replace(/[\s-]/g, '').toUpperCase();
  if (isbn && !/^(\d{9}[\dX]|\d{13})$/.test(isbn)) {
    throw new Error('Enter a 10- or 13-character ISBN.');
  }
  return isbn || null;
}

// Build the Open Library image URL. Missing covers return an error instead of a blank image.
const isbnCover = isbn => `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`;
// Normalize case and punctuation so equivalent title and author text can match.
const normalizeName = name => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Prefer the ISBN edition. Without one, only suggest an exact title and author match.
async function suggestCover(form, author) {
  const result = form.querySelector('[data-cover-suggestion]');
  const title = form.elements.title.value.trim();
  const isbn = normalizeIsbn(form.elements.isbn.value);
  result.textContent = 'Looking for a cover…';
  let url = isbn ? isbnCover(isbn) : null;
  if (!isbn) {
    if (!title || !form.elements.author_id.value) {
      result.textContent = 'Enter the title and choose its author first.';
      return;
    }
    const query = new URLSearchParams({ title, author, fields:'title,author_name,cover_i', limit:'8' });
    // Limit lookup time so admins can use a manual URL if the provider is slow.
    const response = await fetch(`https://openlibrary.org/search.json?${query}`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Cover lookup is unavailable. You can paste an image URL.');
    const { docs } = await response.json();
    const match = docs.find(book => Number.isSafeInteger(book.cover_i) &&
      normalizeName(book.title) === normalizeName(title) &&
      book.author_name?.some(name => normalizeName(name) === normalizeName(author)));
    if (match) url = `https://covers.openlibrary.org/b/id/${match.cover_i}-M.jpg?default=false`;
  }
  result.textContent = url ? '' : 'No matching cover found. You can paste an image URL.';
  if (!url) return;
  const image = new Image();
  image.alt = 'Suggested book cover';
  image.width = 90;
  const choose = document.createElement('button');
  choose.type = 'button';
  choose.className = 'secondary';
  choose.textContent = 'Use this cover';
  choose.dataset.action = 'use-cover';
  choose.dataset.url = url;
  // Offer the suggested cover only after the browser loads it successfully.
  image.onload = () => result.replaceChildren(image, choose);
  image.onerror = () => { result.textContent = 'No cover available. You can paste an image URL.'; };
  image.src = url;
}

export { coverUrl, normalizeIsbn, isbnCover, suggestCover };
