// Escape values interpolated into HTML.
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c]
  );

// Build a select option and keep the current selection.
function option(value, title, selected) {
  return `<option value="${esc(value)}"${String(value) === String(selected) ? ' selected' : ''}>${esc(title)}</option>`;
}

// Build a labeled input with an escaped value.
function input(name, title, value, attrs = '') {
  return `<label>${title}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
}
// Build a labeled multiline field.
function textarea(name, title, value) {
  return `<label>${title}<textarea name="${name}" maxlength="4000">${esc(value)}</textarea></label>`;
}
// Build a required selection from related records.
function selectField(name, title, items, current, toText) {
  return `<label>${title}<select name="${name}" required><option value="">Select ${title.toLowerCase()}</option>
    ${items.map((row) => option(row.id, toText(row), current)).join('')}</select></label>`;
}

export { esc, option, input, textarea, selectField };
