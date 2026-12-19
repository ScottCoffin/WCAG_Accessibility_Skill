import fs from 'node:fs';
import path from 'node:path';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function writeRecord(cfg, rec) {
  fs.mkdirSync(cfg.outputDir, { recursive: true });
  const name = [rec.scenario, rec.project, rec.kind, rec.label].map((x) => slug(String(x ?? ''))).join('__');
  const full = { timestamp: new Date().toISOString(), ...rec };
  fs.writeFileSync(path.join(cfg.outputDir, `${name}.json`), JSON.stringify(full, null, 1));
  return name;
}
