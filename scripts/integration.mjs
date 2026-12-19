#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { startFixtureServer } from '../fixtures/server.mjs';

const server = await startFixtureServer();
const fixtureURL = `http://127.0.0.1:${server.address().port}/`;
const run = async (args) => {
  const child = spawn(process.execPath, args, {
    stdio: 'inherit',
    env: { ...process.env, A11Y_CONFIG: path.resolve('fixtures/a11y.config.json'), A11Y_BASE_URL: fixtureURL },
  });
  const [code] = await once(child, 'exit');
  if (code !== 0) throw new Error(`${args.join(' ')} exited ${code}`);
};
try {
  await run(['node_modules/@playwright/test/cli.js', 'test', '--reporter=list']);
  await run(['scripts/report.mjs']);
} finally {
  await new Promise((resolve) => server.close(resolve));
}
