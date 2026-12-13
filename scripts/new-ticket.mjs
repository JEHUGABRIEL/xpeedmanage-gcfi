#!/usr/bin/env node
// Crée un ticket de suivi dans docs/tickets/T-XXXX.md
// Usage : node scripts/new-ticket.mjs --type feature --title "Titre" [--branch feature/T-0007-slug]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'docs', 'tickets');
const TEMPLATE = path.join(DIR, '_template.md');

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : undefined;
};

const type = (opt('type') || 'feature').toLowerCase();
const title = opt('title');

const TYPES = {
  feature: { prefix: 'feature', label: 'feature' },
  bug: { prefix: 'fix', label: 'bug' },
  chore: { prefix: 'chore', label: 'chore' },
  docs: { prefix: 'docs', label: 'docs' },
};

if (!title) {
  console.error('Erreur : --title est obligatoire.');
  console.error('Exemple : node scripts/new-ticket.mjs --type feature --title "Multi-entreprise"');
  process.exit(1);
}
if (!TYPES[type]) {
  console.error('Type inconnu : ' + type + '. Utiliser feature, bug, chore ou docs.');
  process.exit(1);
}

fs.mkdirSync(DIR, { recursive: true });

// Numéro suivant
const files = fs.readdirSync(DIR).filter((f) => /^T-\d{4}\.md$/.test(f));
const max = files.reduce((m, f) => Math.max(m, Number(f.slice(2, 6))), 0);
const id = 'T-' + String(max + 1).padStart(4, '0');

// Slug
const slug = title
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 44)
  .replace(/-+$/, "");

const branch = opt('branch') || `${TYPES[type].prefix}/${id}-${slug}`;
const date = new Date().toISOString().slice(0, 10);

const template = fs.existsSync(TEMPLATE)
  ? fs.readFileSync(TEMPLATE, 'utf8')
  : '# {{ID}} — {{TITLE}}\n\n- **Type** : {{TYPE}}\n';

const body = template
  .replaceAll('{{ID}}', id)
  .replaceAll('{{TITLE}}', title)
  .replaceAll('{{TYPE}}', TYPES[type].label)
  .replaceAll('{{BRANCH}}', branch)
  .replaceAll('{{DATE}}', date);

const file = path.join(DIR, id + '.md');
if (fs.existsSync(file)) {
  console.error('Le ticket ' + id + ' existe déjà.');
  process.exit(1);
}
fs.writeFileSync(file, body, 'utf8');

console.log('Ticket créé : ' + path.relative(ROOT, file));
console.log('Branche    : ' + branch);

// Miroir GitHub si la CLI est disponible
const gh = spawnSync('gh', ['--version'], { stdio: 'ignore', shell: process.platform === 'win32' });
if (gh.status === 0) {
  const issue = spawnSync('gh', ['issue', 'create', '--title', `${id} — ${title}`, '--body-file', file], {
    cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32',
  });
  if (issue.status === 0) console.log('Issue GitHub : ' + issue.stdout.trim());
  else console.log('Issue GitHub non créée : ' + (issue.stderr || '').trim().split('\n')[0]);
} else {
  console.log('CLI gh absente : ticket local seulement (synchronisable plus tard).');
}
