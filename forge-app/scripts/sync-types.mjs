// Copies the shared DTOs to the UI. Edit forge-app/src/shared/types.ts, never the copy.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const src = new URL('../src/shared/types.ts', import.meta.url);
const dstDir = new URL('../static/safeshift/src/shared/', import.meta.url);
mkdirSync(dstDir, { recursive: true });
const body = readFileSync(src, 'utf8');
writeFileSync(new URL('types.ts', dstDir), `// generated — edit forge-app/src/shared/types.ts (npm run sync:types)\n${body}`);
console.log('types synced');
