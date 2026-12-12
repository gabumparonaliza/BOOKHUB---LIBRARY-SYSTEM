// Serve the built frontend locally using an explicit list of public files.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

// Map allowed request paths to frontend files and their response types.
const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/demo-data.js', ['demo-data.js', 'text/javascript']],
  ['/auth-view.js', ['auth-view.js', 'text/javascript']],
  ['/book-covers.js', ['book-covers.js', 'text/javascript']],
  ['/form-fields.js', ['form-fields.js', 'text/javascript']],
  ['/config.js', ['config.js', 'text/javascript']],
  ['/sample.js', ['sample.js', 'text/javascript']],
  ['/bookhub.svg', ['bookhub.svg', 'image/svg+xml']],
]);

// Serve only listed files and return a 404 for unknown routes.
createServer(async (request, response) => {
  const entry = files.get(new URL(request.url, 'http://localhost').pathname);
  if (!entry) {
    response.writeHead(404).end('Not found');
    return;
  }
  const [name, type] = entry;
  try {
    const content = await readFile(new URL('./dist/' + name, import.meta.url));
    response.writeHead(200, {
      'Content-Type': type + '; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    response.end(content);
  } catch {
    response.writeHead(500).end('Could not read the requested file');
  }
}).listen(4173, 'localhost', () =>
  console.log('BookHub is at http://localhost:4173')
);
