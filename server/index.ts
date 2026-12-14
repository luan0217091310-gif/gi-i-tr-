import { createServer } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiHandler } from './app';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3001);
const DB_PATH = process.env.DB_PATH ?? resolve(__dirname, 'data', 'db.json');

const handler = createApiHandler(DB_PATH);
const server = createServer((req, res) => {
  void handler(req, res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[Bài Vui Backend] API đang chạy tại http://localhost:${PORT} (DB: ${DB_PATH})`);
});
