'use strict';

/**
 * GET /api/profiles?user_ids= used to run one "does this owner have a paid,
 * current plan?" query per profile (Sentry EMPIRE-X-BACKEND-6, N+1). The list
 * now asks once for all owners. The rules are unchanged: business details of
 * a paid, current plan are shown; a free plan's are blanked for everyone but
 * the owner.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

let app; let paid; let free; let personal; let viewer;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });

async function markBusinessProfile(user, name) {
  await pool.query(
    "UPDATE user_profiles SET has_business_profile=TRUE, business_name=$2 WHERE user_id=$1",
    [user.id, name],
  );
}

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/profiles', require('../../routes/profiles'));
  [paid, free, personal, viewer] = [await createUser(), await createUser(), await createUser(), await createUser()];
  await createPublicBusiness(paid.id);
  const { rows: [biz] } = await pool.query(
    "INSERT INTO businesses (owner_id, business_name, business_category, visibility) VALUES ($1, 'Free Plan Shop', 'shop', 'public') RETURNING id",
    [free.id],
  );
  await pool.query(
    `INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end)
     VALUES ($1, 'freemium', 'active', NOW(), NOW() + INTERVAL '30 days')`,
    [biz.id],
  );
  await markBusinessProfile(paid, 'Paid Plan Shop');
  await markBusinessProfile(free, 'Free Plan Shop');
});

afterAll(async () => {
  for (const u of [paid, free, personal, viewer]) if (u) await deleteUser(u.id);
});

/** Counts plan-visibility queries made by the route (through its own pool handle). */
async function countVisibilityQueries(run) {
  const dbPoolModule = require('../../db/pool');
  const routePool = dbPoolModule.default ?? dbPoolModule;
  const original = routePool.query;
  let count = 0;
  routePool.query = (...args) => {
    if (String(args[0]).includes('current_period_end')) count += 1;
    return original.apply(routePool, args);
  };
  try {
    const res = await run();
    return { res, count };
  } finally {
    routePool.query = original;
  }
}

const byUser = (rows, u) => rows.find((r) => String(r.user_id) === String(u.id));

it('checks plan visibility once for a whole batch, with the same rules as before', async () => {
  const ids = [paid.id, free.id, personal.id].join(',');
  const { res, count } = await countVisibilityQueries(() => request(app).get(`/api/profiles?user_ids=${ids}`).set(auth(viewer)));
  expect(res.status).toBe(200);
  expect(count).toBe(1);

  expect(byUser(res.body, paid)).toMatchObject({ has_business_profile: true, business_name: 'Paid Plan Shop' });
  expect(byUser(res.body, free)).toMatchObject({ has_business_profile: false, business_name: null });
  expect(byUser(res.body, personal)).toBeDefined();
});

it('lets the owner see their own business details on a free plan', async () => {
  const res = await request(app).get(`/api/profiles?user_ids=${free.id}`).set(auth(free));
  expect(byUser(res.body, free)).toMatchObject({ has_business_profile: true, business_name: 'Free Plan Shop' });
});

it('skips the visibility query when no profile in the list has a business', async () => {
  const { res, count } = await countVisibilityQueries(() => request(app).get(`/api/profiles?user_ids=${personal.id}`).set(auth(viewer)));
  expect(res.status).toBe(200);
  expect(count).toBe(0);
});
