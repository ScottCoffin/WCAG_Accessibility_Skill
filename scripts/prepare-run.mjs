import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../lib/config.mjs';

export default function prepareRun() {
  const cfg = loadConfig();
  const cwd = fs.realpathSync(process.cwd());
  const target = path.resolve(cfg.outputDir);
  const relative = path.relative(cwd, target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`outputDir must be a subdirectory of the current project: ${cfg.outputDir}`);
  }
  if (fs.existsSync(target)) {
    const real = fs.realpathSync(target);
    const realRelative = path.relative(cwd, real);
    if (!realRelative || realRelative.startsWith('..') || path.isAbsolute(realRelative)) {
      throw new Error(`outputDir resolves outside the current project: ${cfg.outputDir}`);
    }
    fs.rmSync(target, { recursive: true });
  }
  fs.mkdirSync(target, { recursive: true });
}
