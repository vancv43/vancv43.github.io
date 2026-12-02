// Link each publication to its public GitHub code repository.
// A repo is matched automatically when its README mentions the paper's DOI;
// entries already present in src/data/codeLinks.json (hand-added) are kept.
// Usage: node scripts/sync-code-links.mjs
import fs from 'node:fs';

const OWNER = 'vancv43';
const PUBS = new URL('../src/data/publications.json', import.meta.url);
const LINKS = new URL('../src/data/codeLinks.json', import.meta.url);
const headers = { 'User-Agent': 'code-link-sync', ...(process.env.GH_TOKEN ? { Authorization: `Bearer ${process.env.GH_TOKEN}` } : {}) };

const pubs = JSON.parse(fs.readFileSync(PUBS, 'utf8'));
const links = JSON.parse(fs.readFileSync(LINKS, 'utf8'));
const dois = pubs.map((p) => p.doi && p.doi.toLowerCase()).filter(Boolean);

const repos = [];
for (let page = 1; page < 5; page += 1) {
  const r = await fetch(`https://api.github.com/users/${OWNER}/repos?per_page=100&page=${page}`, { headers });
  if (!r.ok) throw new Error(`GitHub repos ${r.status}`);
  const chunk = await r.json();
  repos.push(...chunk);
  if (chunk.length < 100) break;
}

let added = 0;
for (const repo of repos) {
  if (repo.fork || repo.name === `${OWNER}.github.io`) continue;
  const r = await fetch(`https://raw.githubusercontent.com/${OWNER}/${repo.name}/${repo.default_branch}/README.md`, { headers });
  if (!r.ok) continue;
  const text = (await r.text()).toLowerCase();
  for (const doi of dois) {
    if (!links[doi] && text.includes(doi)) {
      links[doi] = repo.html_url;
      added += 1;
      console.log(`code link: ${doi} -> ${repo.html_url}`);
    }
  }
}
const out = `${JSON.stringify(Object.fromEntries(Object.entries(links).sort()), null, 2)}\n`;
if (out !== fs.readFileSync(LINKS, 'utf8')) fs.writeFileSync(LINKS, out);
console.log(`Code links: ${Object.keys(links).length} (+${added})`);
