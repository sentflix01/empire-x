#!/usr/bin/env node
// Start the backend (:3001) and the Next.js frontend (:3002) dev servers
// together, on Windows, macOS and Linux (`npm run dev` from the repo root).
// Each line of output is prefixed with the package name. Ctrl+C, or either
// server exiting, stops both. No dependencies: Node's own child_process only.
// The old script used `start ... cmd /k`, which works only on Windows (audit NB-076).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packages = [
  { name: 'backend', color: 36 },
  { name: 'frontend-next', color: 35 },
];

for (const { name } of packages) {
  if (!existsSync(path.join(root, name, 'node_modules'))) {
    console.error(`${name}/node_modules is missing. Run "npm run install:all" first (see docs/ONBOARDING.md).`);
    process.exit(1);
  }
}

const children = [];
let stopping = false;

function prefixLines(stream, label, out) {
  let buffered = '';
  stream.on('data', (chunk) => {
    buffered += chunk.toString();
    const lines = buffered.split(/\r?\n/);
    buffered = lines.pop() ?? '';
    for (const line of lines) out.write(`${label} ${line}\n`);
  });
  stream.on('end', () => {
    if (buffered) out.write(`${label} ${buffered}\n`);
  });
}

function stopAll(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    try {
      // Off Windows each server runs in its own process group, so this also
      // stops the tsx / next processes that npm started.
      if (process.platform === 'win32') child.kill('SIGTERM');
      else process.kill(-child.pid, 'SIGTERM');
    } catch {
      // Already gone.
    }
  }
  process.exitCode = code;
  // Last resort if a server ignores SIGTERM.
  setTimeout(() => process.exit(code), 10_000).unref();
}

for (const { name, color } of packages) {
  const label = `\x1b[${color}m[${name}]\x1b[0m`;
  // shell: true on Windows so npm.cmd resolves; arguments are fixed strings.
  const child = spawn('npm', ['run', 'dev'], {
    cwd: path.join(root, name),
    env: process.env,
    shell: process.platform === 'win32',
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  prefixLines(child.stdout, label, process.stdout);
  prefixLines(child.stderr, label, process.stderr);
  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.error(`${label} exited (${signal ?? code}); stopping the other server.`);
      stopAll(code ?? 1);
    }
  });
  children.push(child);
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
