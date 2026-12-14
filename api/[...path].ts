import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiHandler } from '../server/app';

const DB_PATH = process.env.DB_PATH ?? '/tmp/huuluan-baivui-db.json';
const handler = createApiHandler(DB_PATH);

export default async function vercelHandler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handler(req, res);
}
