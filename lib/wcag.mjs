import fs from 'node:fs';

// axe tags such as "wcag143" / "wcag1410" / "wcag2411" -> "1.4.3" / "1.4.10" / "2.4.11".
// Level/version tags such as "wcag2aa" or "wcag21aa" contain letters and return null.
export function tagToSc(tag) {
  const m = /^wcag(\d)(\d)(\d+)$/.exec(tag);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : null;
}

export function scsFromTags(tags = []) {
  return [...new Set(tags.map(tagToSc).filter(Boolean))];
}

export function loadScList(file = new URL('../data/wcag22-aa.json', import.meta.url)) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
