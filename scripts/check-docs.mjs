#!/usr/bin/env node
// Documentation checks (make docs-check, part of make lint):
//   1. every relative link in a Markdown file leads to a file in the repository
//   2. every docs/….md path named in code, scripts or settings exists
//   3. no path from somebody's own computer (/Users/name, /Volumes/disk) in a document
//   4. other companies' products are named only where there is a reason to
//   5. every file docker-compose.yml mounts read-only is in the repository, so a fresh clone starts
//   6. every repository file the website links to exists
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, lstatSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 1 << 26 })
  .split('\n')
  .filter((f) => f && existsSync(f) && lstatSync(f).isFile());
const text = tracked.filter((f) => /\.(md|ts|tsx|js|mjs|json|sh|yml|yaml|prisma|example|mmd|csv|py)$|(^|\/)(Makefile|Dockerfile)$/.test(f) && !/package-lock|prisma\/migrations\//.test(f));
const problems = [];
const say = (file, body, index, message) => problems.push(`${file}:${body.slice(0, index).split('\n').length}  ${message}`);

// files that may name these products: the point-values feed (its licence asks for credit) and historical research
const NAMES = /cardpointers|awardwallet|maxrewards(?!Cents)|decompil|reverse[- ]engineer/gi;
const NAMES_ALLOWED = [/^docs\/internal\//, /^docs\/architecture\/decisions\.md$/, /^docs\/environment-variables\.md$/, /^docs\/architecture\/features\/card-refresh-engine\.md$/, /^TRADEMARKS\.md$/, /^docs\/security\/privacy\.md$/];

for (const file of text) {
  const body = readFileSync(file, 'utf8');
  if (file.endsWith('.md')) {
    const prose = body.replace(/```[\s\S]*?```/g, (m) => m.replace(/[^\n]/g, ' ')).replace(/`[^`\n]*`/g, (m) => ' '.repeat(m.length));
    for (const m of prose.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)) {
      const target = (m[1] ?? m[2]).split('#')[0];
      if (!target || /^[a-z]+:/i.test(target)) continue;
      if (!existsSync(normalize(join(dirname(file), decodeURIComponent(target))))) say(file, body, m.index, `broken link: ${target}`);
    }
    for (const m of body.matchAll(/\/Users\/(?!me\b|you\b|<)[\w.-]+|\/Volumes\/(?!<)[\w.-]+/g)) say(file, body, m.index, `a path from one computer: ${m[0]}`);
    if (!NAMES_ALLOWED.some((r) => r.test(file))) for (const m of body.matchAll(NAMES)) say(file, body, m.index, `names another product: ${m[0]}`);
  }
  if (file === 'scripts/check-docs.mjs') continue;
  for (const m of body.matchAll(/(?<![\w/-])docs\/[\w/.-]+?\.md\b/g)) if (!existsSync(m[0])) say(file, body, m.index, `no such document: ${m[0]}`);
}
for (const file of tracked.filter((f) => /^docker-compose[\w.-]*\.yml$/.test(f))) {
  const body = readFileSync(file, 'utf8');
  for (const m of body.matchAll(/^\s+- \.\/([\w./-]+):[^:\s]+:ro\b/gm))
    if (!tracked.some((f) => f === m[1] || f.startsWith(`${m[1]}/`))) say(file, body, m.index, `mounts a file that is missing or ignored by git: ${m[1]}`);
}
// the website links to files in this repository, and has its own images and styles
for (const file of tracked.filter((f) => /^website\/.*\.html$/.test(f))) {
  const body = readFileSync(file, 'utf8');
  for (const m of body.matchAll(/pointwise-app\/blob\/main\/([^"#]+)/g)) if (!tracked.includes(m[1])) say(file, body, m.index, `no such file: ${m[1]}`);
  for (const m of body.matchAll(/(?:src|href)="(?:\/pointwise-app\/)?((?:images|fonts)\/[^"]+|style\.css)"/g)) if (!tracked.includes(`website/${m[1]}`)) say(file, body, m.index, `no such file: ${m[1]}`);
}
if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} documentation problem${problems.length === 1 ? '' : 's'}`);
  process.exit(1);
}
console.log(`documentation is consistent (${text.filter((f) => f.endsWith('.md')).length} documents)`);
