import { DEFAULT_PRIORITIES, DEFAULT_ROLE_IDS, DEFAULT_STATUSES } from '@toppo-tracker/core';
import { schema } from '@toppo-tracker/db';
import {
  apiErrorSchema,
  createIssueResponseSchema,
  createRoleResponseSchema,
  meResponseSchema,
  type StatisticsResponse,
  statisticsResponseSchema,
} from '@toppo-tracker/shared';
import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  buildTestApp,
  cookieHeader,
  createTestUser,
  setupTestDatabase,
  TEST_SETUP_CODE,
} from '../../test-helpers.ts';

/*
 * Statistics count the issues their reader may open, where they see statistics: in SQL, so that
 * no total tells of an issue out of their sight.
 */

const context = setupTestDatabase();
let app: FastifyInstance;
type Person = 'ada' | 'grace' | 'rita' | 'otto';
const cookies: Record<Person, string> = { ada: '', grace: '', rita: '', otto: '' };
const ids: Record<Person, string> = { ada: '', grace: '', rita: '', otto: '' };

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'correct horse battery staple';
const RESOLVED = DEFAULT_STATUSES.find(({ kind }) => kind === 'resolved')?.id ?? '';
const URGENT = DEFAULT_PRIORITIES.find(({ kind }) => kind === 'urgent')?.id ?? '';

function call(method: 'GET' | 'POST' | 'PUT', url: string, who: Person, body?: object) {
  return app.inject({
    method,
    url,
    headers: { origin: ORIGIN, cookie: cookies[who] },
    ...(body ? { body } : {}),
  });
}

/** What `who` is answered, the statistic asked as the web app asks it. */
async function statisticOf(who: Person, query: string): Promise<StatisticsResponse> {
  const response = await call('GET', `/api/v1/statistics?${query}`, who);
  expect(response.statusCode, response.body).toBe(200);
  return statisticsResponseSchema.parse(response.json());
}

const counts = ({ groups }: StatisticsResponse) => groups.map(({ label, count }) => [label, count]);

async function report(who: Person, projectKey: string, more: object = {}): Promise<string> {
  const response = await call('POST', `/api/v1/projects/${projectKey}/issues`, who, {
    title: 'Empty CSV export',
    ...more,
  });
  expect(response.statusCode, response.body).toBe(201);
  return createIssueResponseSchema.parse(response.json()).key;
}

async function resolve(key: string): Promise<void> {
  const moved = await call('PUT', `/api/v1/issues/${key}/status`, 'ada', { statusId: RESOLVED });
  expect(moved.statusCode, moved.body).toBe(204);
}

/** Dates an issue as if it had been created and closed that many days ago. */
async function dated(key: string, createdDaysAgo: number, closedDaysAgo?: number): Promise<void> {
  const number = Number(key.split('-')[1]);
  await context.database.db
    .update(schema.issues)
    .set({
      createdAt: sql`now() - make_interval(days => ${createdDaysAgo})`,
      ...(closedDaysAgo === undefined
        ? {}
        : { closedAt: sql`now() - make_interval(days => ${closedDaysAgo})` }),
    })
    .where(
      sql`${schema.issues.number} = ${number} and ${schema.issues.projectId} = (select id from projects where key = ${key.split('-')[0]})`,
    );
}

beforeAll(async () => {
  app = await buildTestApp({ database: context.database });
  const setup = await app.inject({
    method: 'POST',
    url: '/api/v1/setup',
    body: {
      setupCode: TEST_SETUP_CODE,
      admin: { name: 'Ada Lovelace', email: 'ada@example.com', password: PASSWORD },
    },
  });
  expect(setup.statusCode).toBe(201);
  const person = (name: string, email: string, instanceRoleId: string) =>
    createTestUser(context.database, { name, email, password: PASSWORD, instanceRoleId });
  ids.grace = await person('Grace Hopper', 'grace@example.com', DEFAULT_ROLE_IDS.team);
  ids.rita = await person('Rita Client', 'rita@example.com', DEFAULT_ROLE_IDS.requester);
  ids.otto = await person('Otto Client', 'otto@example.com', DEFAULT_ROLE_IDS.requester);
  for (const who of ['ada', 'grace', 'rita', 'otto'] as const) {
    const signedIn = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/email',
      headers: { origin: ORIGIN },
      body: { email: `${who}@example.com`, password: PASSWORD },
    });
    expect(signedIn.statusCode).toBe(200);
    cookies[who] = cookieHeader(signedIn);
  }
  for (const [key, name] of [
    ['WEB', 'Website'],
    ['OPS', 'Operations'],
    ['OLD', 'Old site'],
  ] as const) {
    expect((await call('POST', '/api/v1/projects', 'ada', { key, name })).statusCode).toBe(201);
  }
  // A role that reads its own issues only, and their statistics: Otto's, in WEB.
  const created = await call('POST', '/api/v1/roles', 'ada', { name: 'Partner', color: 'pink' });
  const partner = createRoleResponseSchema.parse(created.json()).id;
  const given = await call('PUT', '/api/v1/roles/permissions', 'ada', {
    changes: [{ roleId: partner, from: [], to: ['issue.read.own', 'issue.create', 'stats.read'] }],
  });
  expect(given.statusCode, given.body).toBe(204);
  const join = (userIds: string[], roleId: string | null) =>
    call('POST', '/api/v1/projects/WEB/members', 'ada', { userIds, roleId });
  expect((await join([ids.grace, ids.rita], null)).statusCode).toBe(204);
  expect((await join([ids.otto], partner)).statusCode).toBe(204);

  // WEB: four issues, one of them Otto's, one urgent and given to Grace, one resolved.
  await report('ada', 'WEB');
  await report('ada', 'WEB', { priorityId: URGENT, assigneeId: ids.grace });
  await resolve(await report('rita', 'WEB'));
  await report('otto', 'WEB');
  // OPS, which Grace does not reach: two. OLD, archived: one.
  await report('ada', 'OPS');
  await report('ada', 'OPS');
  await report('ada', 'OLD');
  await context.database.db
    .update(schema.projects)
    .set({ archivedAt: new Date() })
    .where(eq(schema.projects.key, 'OLD'));
});

describe('statistics', () => {
  it('count the issues of every project one sees statistics in, archived ones aside', async () => {
    const byProject = await statisticOf('ada', 'groupBy=project');

    expect(counts(byProject)).toStrictEqual([
      ['Website', 4],
      ['Operations', 2],
    ]);
    expect(byProject).toMatchObject({ count: 6, value: 6, others: null });
    expect(byProject.groups[0]).toMatchObject({ key: 'WEB', color: expect.any(String) });
    // An archived project still tells its own.
    expect(await statisticOf('ada', 'projectKey=OLD')).toMatchObject({ count: 1, groups: [] });
  });

  it('group by status, priority, category and assignee, open, closed or both', async () => {
    expect(counts(await statisticOf('ada', 'projectKey=WEB&groupBy=status'))).toStrictEqual([
      ['New', 3],
      ['Resolved', 1],
    ]);
    expect(
      counts(await statisticOf('ada', 'projectKey=WEB&groupBy=status&state=open')),
    ).toStrictEqual([['New', 3]]);
    expect(await statisticOf('ada', 'projectKey=WEB&state=closed')).toMatchObject({ count: 1 });
    // From the most urgent, whatever their numbers.
    expect(counts(await statisticOf('ada', 'projectKey=WEB&groupBy=priority'))).toStrictEqual([
      ['Urgent', 1],
      ['Normal', 3],
    ]);
    expect(counts(await statisticOf('ada', 'projectKey=WEB&groupBy=category'))).toStrictEqual([
      ['Request', 4],
    ]);
    const byAssignee = await statisticOf('ada', 'projectKey=WEB&groupBy=assignee');
    expect(byAssignee.groups.map(({ key, label, count }) => [key, label, count])).toStrictEqual([
      [null, null, 3],
      [ids.grace, 'Grace Hopper', 1],
    ]);
  });

  it('count only what their reader reaches and may open', async () => {
    // Grace works in WEB only.
    expect(counts(await statisticOf('grace', 'groupBy=project'))).toStrictEqual([['Website', 4]]);
    const elsewhere = await call('GET', '/api/v1/statistics?projectKey=OPS', 'grace');
    expect(elsewhere.statusCode).toBe(404);
    // Otto reads his own issues, and their statistics: one, wherever he asks.
    expect(await statisticOf('otto', 'projectKey=WEB')).toMatchObject({ count: 1 });
    expect(counts(await statisticOf('otto', 'groupBy=project'))).toStrictEqual([['Website', 1]]);
    expect(counts(await statisticOf('otto', 'groupBy=status'))).toStrictEqual([['New', 1]]);
  });

  it('are kept from those who do not see statistics, in a project or anywhere', async () => {
    for (const query of ['', 'projectKey=WEB', 'groupBy=status']) {
      const refused = await call('GET', `/api/v1/statistics?${query}`, 'rita');
      expect(refused.statusCode, query).toBe(403);
      expect(apiErrorSchema.parse(refused.json()).error.code).toBe('FORBIDDEN');
    }
    const anonymous = await app.inject({ method: 'GET', url: '/api/v1/statistics' });
    expect(anonymous.statusCode).toBe(401);
  });

  it.each([
    'groupBy=reporter',
    'measure=sum',
    'days=0',
    'days=9999',
    'state=late',
    'projectKey=a b',
  ])('refuse %s', async (query) => {
    expect((await call('GET', `/api/v1/statistics?${query}`, 'ada')).statusCode).toBe(400);
  });

  it('average the time issues took to close, among those closed lately', async () => {
    const quick = await report('ada', 'OPS');
    const slow = await report('ada', 'OPS');
    await resolve(quick);
    await resolve(slow);
    await dated(quick, 3, 2);
    await dated(slow, 60, 57);
    const day = 86_400;

    const all = await statisticOf('ada', 'projectKey=OPS&measure=resolutionTime');
    expect(all.count).toBe(2);
    expect(all.value).toBeCloseTo(2 * day, -2);
    const lately = await statisticOf('ada', 'projectKey=OPS&measure=resolutionTime&days=30');
    expect(lately.count).toBe(1);
    expect(lately.value).toBeCloseTo(day, -2);
    // Open issues took no time yet: they are not averaged.
    expect(await statisticOf('ada', 'projectKey=OLD&measure=resolutionTime')).toStrictEqual({
      count: 0,
      value: null,
      groups: [],
      others: null,
    });
  });

  it('count by week of creation or closing, every week answered, the empty ones too', async () => {
    const created = await statisticOf('ada', 'projectKey=OPS&groupBy=createdWeek&days=28');
    const closed = await statisticOf('ada', 'projectKey=OPS&groupBy=closedWeek&days=28');

    expect(created.groups.length).toBeGreaterThanOrEqual(5);
    expect(created.groups.length).toBeLessThanOrEqual(6);
    expect(created.groups.map(({ key }) => key)).toStrictEqual(
      created.groups.map(({ key }) => key).toSorted(),
    );
    expect(created.groups.every(({ key }) => /^\d{4}-\d{2}-\d{2}$/.test(key ?? ''))).toBe(true);
    // Three made lately, the fourth sixty days ago; one closed lately, the other long ago.
    expect(created.count).toBe(3);
    expect(closed.count).toBe(1);
    expect(created.groups.some(({ count }) => count === 0)).toBe(true);
    // Twelve weeks unless told.
    const twelve = await statisticOf('ada', 'projectKey=OPS&groupBy=createdWeek');
    expect(twelve.groups.length).toBeGreaterThanOrEqual(13);
    expect(twelve.count).toBe(4);
  });

  it('tell the web app who sees statistics somewhere', async () => {
    const reads = async (who: Person) =>
      meResponseSchema.parse((await call('GET', '/api/v1/me', who)).json()).user?.readsStatistics;

    expect([
      await reads('ada'),
      await reads('grace'),
      await reads('otto'),
      await reads('rita'),
    ]).toStrictEqual([true, true, true, false]);
  });
});
