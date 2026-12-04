// One Worker serves both hosts: put the public site's prerendered pages inside the CRM's asset folder, under /_site/ (src/server.ts picks them for dontalist.com).
import { cpSync, rmSync, existsSync } from 'node:fs';
const from = 'dist/site/browser', to = 'dist/calendar-app/browser/_site';
if (!existsSync(from)) throw new Error('Run `ng build site` first');
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
for (const f of ['index.html', 'index.csr.html', 'en/index.html', 'fr/index.html', 'robots.txt', 'sitemap.xml']) if (!existsSync(`${to}/${f}`)) throw new Error(`Public site file missing from the build: ${f}`);
console.log(`Public site copied to ${to}`);
