#!/usr/bin/env node
/**
 * Markdown link check (audit NB-156). Offline, no dependencies.
 *
 *   node scripts/check-md-links.mjs            # check every tracked .md file; exit 1 on a broken link
 *   node scripts/check-md-links.mjs --json out.json
 *
 * Checks, in every Markdown file tracked by git:
 * - relative links and images ([text](path), ![alt](path), reference
 *   definitions, <a href>, <img src>) point at a file or folder that exists;
 * - #anchors into Markdown files (same file or another) match a heading, using
 *   GitHub's slug rules (lower case; punctuation except "-" and "_" dropped;
 *   spaces become "-"; "-1", "-2" for repeated headings), or an id/name attribute.
 * Links inside fenced or inline code are ignored. External URLs (http:, https:,
 * mailto:, any scheme) are never fetched and never fail the check.
 *
 * Generated trees (docs/Production/, docs/log-report/, restored 2026-12-10),
 * docs/backend/API_REFERENCE.md and the local docs/DOCS_FRESHNESS.md report are reported as warnings only: fix their generator, not the output. In GitHub Actions each problem is also printed as an annotation.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GENERATED = [/^docs\/Production\//, /^docs\/log-report\//, /^docs\/backend\/API_REFERENCE\.md$/, /^docs\/DOCS_FRESHNESS\.md$/];
const isGenerated = (rel) => GENERATED.some((re) => re.test(rel));

/** Removes HTML-like tags until none are left (one pass can leave a tag built from the rest). */
function stripTags(text) {
  let out = text;
  let before;
  do { before = out; out = out.replace(/<[^>]+>/g, ''); } while (out !== before);
  return out;
}

/** GitHub-style heading slug (before duplicate numbering). */
export function slugBase(text) {
  return stripTags(text)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

const FENCE = /^\s{0,3}(```+|~~~+)/;

/** Lines outside fenced code blocks, as [lineIndex, text]. */
function* proseLines(text) {
  const lines = text.split(/\r?\n/);
  let fence = '';
  for (let i = 0; i < lines.length; i++) {
    const m = FENCE.exec(lines[i]);
    if (m) {
      if (!fence) fence = m[1][0];
      else if (m[1][0] === fence) fence = '';
      continue;
    }
    if (!fence) yield [i, lines[i], lines[i + 1]];
  }
}

const anchorCache = new Map();
export function anchorsOf(abs) {
  if (anchorCache.has(abs)) return anchorCache.get(abs);
  const set = new Set();
  const counts = new Map();
  let text = '';
  try { text = fs.readFileSync(abs, 'utf8'); } catch { /* missing: no anchors */ }
  for (const [, line, next] of proseLines(text)) {
    let heading = null;
    const atx = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (atx) heading = atx[2];
    else if (next !== undefined && /^\s{0,3}(=+|-+)\s*$/.test(next) && line.trim() && !/^\s*[-*|>]/.test(line)) heading = line.trim();
    if (heading !== null) {
      const base = slugBase(heading);
      const n = counts.get(base) ?? 0;
      set.add(n ? `${base}-${n}` : base);
      counts.set(base, n + 1);
    }
    for (const a of line.matchAll(/<a\s+[^>]*(?:id|name)\s*=\s*["']([^"']+)["']/gi)) set.add(a[1].toLowerCase());
    for (const a of line.matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)) set.add(a[1].toLowerCase());
  }
  anchorCache.set(abs, set);
  return set;
}

/** Link targets on one line of prose (inline code removed). */
export function linkTargets(line) {
  const l = line.replace(/``[^`]*``|`[^`]*`/g, '');
  const found = [];
  const inline = /(!?)\[((?:[^[\]]|\[[^\]]*\])*)\]\(\s*(<[^>]*>|[^\s)]*(?:\([^)]*\)[^\s)]*)*)(?:\s+["'(][^)]*["')])?\s*\)/g;
  for (const m of l.matchAll(inline)) found.push(m[3].replace(/^<|>$/g, ''));
  const ref = /^\s{0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)/.exec(l);
  if (ref) found.push(ref[1].replace(/^<|>$/g, ''));
  for (const m of l.matchAll(/<img\s[^>]*src\s*=\s*["']([^"']+)["']/gi)) found.push(m[1]);
  for (const m of l.matchAll(/<a\s[^>]*href\s*=\s*["']([^"']+)["']/gi)) found.push(m[1]);
  return found.filter(Boolean);
}

export function checkFile(abs, root = ROOT) {
  const problems = [];
  const text = fs.readFileSync(abs, 'utf8');
  for (const [i, line] of proseLines(text)) {
    for (const target of linkTargets(line)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('//')) continue; // external: never fetched
      if (/^\{\{|\$\{|^%/.test(target)) continue; // template placeholders
      const k = target.indexOf('#');
      const rawPath = (k === -1 ? target : target.slice(0, k)).split('?')[0];
      const hash = k === -1 ? null : target.slice(k + 1);
      let decoded = rawPath;
      try { decoded = decodeURIComponent(rawPath); } catch { /* keep raw */ }
      const targetAbs = !decoded ? abs : decoded.startsWith('/') ? path.join(root, decoded) : path.resolve(path.dirname(abs), decoded);
      if (!fs.existsSync(targetAbs)) {
        problems.push({ line: i + 1, target, kind: 'missing file' });
        continue;
      }
      if (hash && /\.mdx?$/i.test(targetAbs)) {
        let h = hash;
        try { h = decodeURIComponent(hash); } catch { /* keep raw */ }
        h = h.toLowerCase();
        if (/^l\d+(-l\d+)?$/.test(h)) continue; // GitHub line links
        if (!anchorsOf(targetAbs).has(h)) problems.push({ line: i + 1, target, kind: 'missing anchor' });
      }
    }
  }
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
  const files = execFileSync('git', ['ls-files', '-z', '--', '*.md', '*.mdx'], { cwd: ROOT, encoding: 'utf8' })
    .split('\0').filter(Boolean).filter((rel) => fs.existsSync(path.join(ROOT, rel)));
  const errors = [];
  const warnings = [];
  for (const rel of files) {
    for (const p of checkFile(path.join(ROOT, rel))) {
      (isGenerated(rel) ? warnings : errors).push({ file: rel, ...p });
    }
  }
  const gha = process.env.GITHUB_ACTIONS === 'true';
  for (const [list, level] of [[errors, 'error'], [warnings, 'warning']]) {
    for (const e of list) {
      const msg = `${e.kind}: ${e.target}${level === 'warning' ? ' (generated file: fix the generator)' : ''}`;
      console.log(gha ? `::${level} file=${e.file},line=${e.line}::${msg}` : `${level.toUpperCase()} ${e.file}:${e.line} ${msg}`);
    }
  }
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ files: files.length, errors, warnings }, null, 1));
  console.log(`md-links: ${files.length} Markdown file(s), ${errors.length} broken link(s), ${warnings.length} in generated files.`);
  process.exitCode = errors.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
