import { sample } from './sample.js';

const demoProfiles = [
  { id: 'member', full_name: 'Demo Reader', role: 'member', bio: '' },
  { id: 'admin', full_name: 'Demo Librarian', role: 'admin', bio: '' },
];

// Add missing sample records and reuse author and category IDs.
function addSampleBooks(data, rows) {
  let nextBookId = Math.max(0, ...data.books.map((book) => book.id)) + 1;
  // Reuse a matching author or category and create a new ID only when needed.
  const addName = (list, name, field) => {
    const existing = list.find((row) => row.name === name);
    if (existing) return existing.id;
    const id = Math.max(0, ...list.map((row) => row.id)) + 1;
    list.push({ id, name, [field]: '' });
    return id;
  };
  for (const [
    title,
    author,
    category,
    published_year,
    copies,
    description,
    color,
  ] of rows) {
    if (data.books.some((book) => book.title === title)) continue;
    data.books.push({
      id: nextBookId++,
      title,
      published_year,
      copies,
      description,
      color,
      author_id: addName(data.authors, author, 'bio'),
      category_id: addName(data.categories, category, 'description'),
    });
  }
  // Track the demo catalog version so future imports can add missing titles.
  data.sampleRevision = 3;
  return data;
}
// Build a fresh demo catalog with separate reader and librarian profiles.
function initialData() {
  return addSampleBooks(
    {
      authors: [],
      categories: [],
      books: [],
      loans: [],
      profiles: structuredClone(demoProfiles),
    },
    sample
  );
}
export { demoProfiles, addSampleBooks, initialData };
