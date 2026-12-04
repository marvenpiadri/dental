// One Worker serves both hosts: put the public site's prerendered pages inside the CRM's asset folder, under /_site/ (src/server.ts picks them for dontalist.com).
import { cpSync, rmSync, existsSync } from 'node:fs';
const from = 'dist/site/browser', to = 'dist/calendar-app/browser/_site';
if (!existsSync(from)) throw new Error('Run `ng build site` first');
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log(`Public site copied to ${to}`);
