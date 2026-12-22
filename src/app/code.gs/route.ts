import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const dynamic = 'force-static';

/** The newest script for the sheet, so it can be copied with one press. */
export async function GET() {
  return new Response(await readFile(join(process.cwd(), 'apps-script/Code.gs'), 'utf8'), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
