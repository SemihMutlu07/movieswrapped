import fs from 'fs';
import path from 'path';

// Canonical store is backend/data/year_wrapped/2026/<user>.json.
// The build copies it to /year-wrapped/2026/<user>.json. There is no data/u/.
const source = path.join(process.cwd(), '../backend/data/year_wrapped/2026');
const destination = path.join(process.cwd(), 'public/year-wrapped/2026');

if (!fs.existsSync(source)) {
  console.error('prepared diary store is missing:', source);
  process.exit(1);
}

fs.mkdirSync(destination, { recursive: true });
let copied = 0;
for (const name of fs.readdirSync(source)) {
  if (
    !name.endsWith('.json')
    || name === 'index.json'
    || name === 'last_report.json'
    || name === 'last_poster_enrich_report.json'
  ) continue;
  fs.copyFileSync(path.join(source, name), path.join(destination, name));
  copied += 1;
}
console.log(`copied ${copied} prepared diaries`);
