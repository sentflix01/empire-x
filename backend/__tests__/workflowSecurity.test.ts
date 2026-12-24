/**
 * NB-097: the security scans stay in place, and every third-party action in a
 * workflow is pinned to a full commit SHA. A tag can be moved to other code
 * (trivy-action's tags were, on 2026-03-19); a commit cannot.
 */
import fs from 'fs';
import path from 'path';

const dir = path.join(__dirname, '..', '..', '.github', 'workflows');
const workflows = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
const read = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');

it('pins every action to a commit SHA', () => {
  const loose: string[] = [];
  for (const file of workflows) {
    for (const m of read(file).matchAll(/^\s*(?:-\s*)?uses:\s*['"]?([^\s'"#]+)/gm)) {
      const ref = m[1];
      if (ref.startsWith('./') || ref.startsWith('docker://')) continue;
      if (!/@[0-9a-f]{40}$/.test(ref)) loose.push(`${file}: ${ref}`);
    }
  }
  expect(loose).toEqual([]);
});

it('never uses the trivy actions whose tags were hijacked', () => {
  expect(workflows.filter((f) => /uses:\s*['"]?aquasecurity\/(trivy-action|setup-trivy)/.test(read(f)))).toEqual([]);
});

it('runs CodeQL, an SBOM and an image scan', () => {
  const scans = read('security-scans.yml');
  expect(scans).toMatch(/github\/codeql-action\/init@/);
  expect(scans).toMatch(/github\/codeql-action\/analyze@/);
  expect(scans).toMatch(/language: \[javascript-typescript, actions\]/);
  expect(scans).toMatch(/anchore\/sbom-action@[\s\S]*format: cyclonedx-json/);
  expect(scans).toMatch(/anchore\/scan-action@[\s\S]*fail-build: true[\s\S]*severity-cutoff: high/);
  expect(scans).toMatch(/schedule:/);
  // Least privilege: write access to code scanning only, per job.
  expect(scans).toMatch(/^permissions:\n {2}contents: read/m);
});

it('fails CI when coverage drops below the floor (NB-094)', () => {
  const ci = read('ci.yml');
  expect(ci).toMatch(/npm run test:coverage/);
  expect(ci).toMatch(/npm run test:db:coverage/);
  expect(ci).toMatch(/npm run test:coverage --prefix frontend-next|working-directory: frontend-next[\s\S]*npm run test:coverage/);
});

// NB-347: a workflow that can reach production secrets installs packages without
// running their install scripts, so a compromised dependency cannot read them.
it('installs without install scripts wherever production secrets are in reach', () => {
  const prodSecret = /secrets\.(DATABASE_URL|DEMO_DATABASE_URL|SUPABASE|BACKUP_R2|R2_|VERCEL_TOKEN|RENDER_)/;
  const unsafe: string[] = [];
  for (const file of workflows) {
    const text = read(file);
    if (!prodSecret.test(text)) continue;
    for (const m of text.matchAll(/^\s*(?:run:\s*)?(npm (?:ci|install)\b[^\n]*)$/gm)) {
      if (!/--ignore-scripts/.test(m[1])) unsafe.push(`${file}: ${m[1].trim()}`);
    }
  }
  expect(unsafe).toEqual([]);
});
