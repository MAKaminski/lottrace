// Build check: the investors page may only be switched on once every [BRACKETED] placeholder is filled.
import { readFileSync } from 'node:fs';

if (process.env.PUBLIC_SHOW_INVESTORS !== 'true') process.exit(0);
const src = readFileSync('src/routes/(site)/investors/+page.svelte', 'utf8');
const found = src.match(/\[[A-Z][A-Z0-9 ,.&'\/-]{2,}\]/g) ?? [];
if (found.length) {
	console.error('PUBLIC_SHOW_INVESTORS=true but /investors still has placeholders:');
	for (const f of new Set(found)) console.error('  ' + f);
	process.exit(1);
}
