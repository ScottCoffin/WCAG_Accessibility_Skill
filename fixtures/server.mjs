import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = `<!doctype html><html lang="en"><head><title>Toolkit fixture</title>
<meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body><main><h1>Toolkit fixture</h1><p>An accessible local test page.</p>
<button type="button" style="min-width:44px;min-height:44px">Run</button></main></body></html>`;

export async function startFixtureServer(port = 0) {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await startFixtureServer(Number(process.env.A11Y_FIXTURE_PORT || 4173));
}
