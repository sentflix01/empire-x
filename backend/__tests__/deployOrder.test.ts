/**
 * NB-343: the frontend goes live only after the backend runs the new commit,
 * and deploy.yml is the only production deploy (Vercel's own Git deploys for
 * main are off in frontend-next/vercel.json; branch previews stay on).
 */
import fs from 'fs';
import path from 'path';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const yaml = require('js-yaml') as { load: (s: string) => unknown };

const root = path.join(__dirname, '..', '..');
type Job = { needs?: string[] | string; if?: string; steps?: Array<{ name?: string; id?: string }> };
const deploy = yaml.load(fs.readFileSync(path.join(root, '.github/workflows/deploy.yml'), 'utf8')) as { jobs: Record<string, Job> };
const needs = (j: Job) => (Array.isArray(j.needs) ? j.needs : j.needs ? [j.needs] : []);

it('deploys the frontend only after the backend deploy succeeded', () => {
  const fe = deploy.jobs['deploy-frontend'];
  expect(needs(fe)).toEqual(expect.arrayContaining(['migrate', 'deploy-backend']));
  expect(fe.if).toContain("needs.deploy-backend.result == 'success'");
});

it('the backend job waits until Render runs the commit', () => {
  const steps = deploy.jobs['deploy-backend'].steps ?? [];
  const trigger = steps.findIndex((s) => s.name === 'Trigger Render deploy');
  const wait = steps.findIndex((s) => s.id === 'live_commit');
  expect(trigger).toBeGreaterThanOrEqual(0);
  expect(wait).toBeGreaterThan(trigger);
});

it('turns off Vercel Git deploys for main only', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'frontend-next/vercel.json'), 'utf8'));
  expect(cfg.git.deploymentEnabled).toEqual({ main: false });
});
