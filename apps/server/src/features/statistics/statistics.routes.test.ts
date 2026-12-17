import { DEFAULT_PRIORITIES, DEFAULT_ROLE_IDS, DEFAULT_STATUSES } from '@toppo-tracker/core';
import { schema } from '@toppo-tracker/db';
import {
  apiErrorSchema,
  createIssueResponseSchema,
  createRoleResponseSchema,
  meResponseSchema,
  type StatisticsResponse,
  statisticDashboardResponseSchema,
  statisticFieldsResponseSchema,
  statisticProjectsResponseSchema,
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
  ids.ada = meResponseSchema.parse((await call('GET', '/api/v1/me', 'ada')).json()).user?.id ?? '';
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

describe('statistics on properties', () => {
  const property = { version: '', platforms: '', owner: '', blocking: '', estimate: '', notes: '' };
  const option: Record<string, string> = {};

  async function createProperty(type: string, name: string, options: string[] = []) {
    const created = await call('POST', '/api/v1/properties', 'ada', {
      type,
      name,
      shownInList: false,
      askedAtCreation: false,
      required: false,
      options: options.map((label) => ({ name: label, color: 'blue' })),
    });
    expect(created.statusCode, created.body).toBe(201);
    return (created.json() as { id: string }).id;
  }

  async function give(key: string, propertyId: string, value: unknown): Promise<void> {
    const given = await call('PUT', `/api/v1/issues/${key}/properties/${propertyId}`, 'ada', {
      value,
    });
    expect(given.statusCode, `${given.body} for ${JSON.stringify(value)}`).toBe(204);
  }

  beforeAll(async () => {
    const app = await call('POST', '/api/v1/projects', 'ada', { key: 'APP', name: 'App' });
    expect(app.statusCode).toBe(201);
    property.version = await createProperty('list', 'Version', ['1.2', '1.3']);
    property.platforms = await createProperty('multiSelect', 'Platforms', ['iOS', 'Android']);
    property.owner = await createProperty('user', 'Owner');
    property.blocking = await createProperty('checkbox', 'Blocking');
    property.estimate = await createProperty('number', 'Estimate');
    property.notes = await createProperty('text', 'Notes');
    const options = await context.database.db
      .select({ id: schema.propertyOptions.id, name: schema.propertyOptions.name })
      .from(schema.propertyOptions);
    for (const { id, name } of options) {
      option[name] = id;
    }
    // Three issues: both platforms and 1.3, three days; iOS and 1.3, five days, blocking; none.
    const [first, second] = [await report('ada', 'APP'), await report('ada', 'APP')];
    await report('ada', 'APP');
    await give(first, property.version, option['1.3']);
    await give(first, property.platforms, [option['iOS'], option['Android']]);
    await give(first, property.estimate, 3);
    await give(first, property.owner, ids.ada);
    await give(second, property.version, option['1.3']);
    await give(second, property.platforms, [option['iOS']]);
    await give(second, property.estimate, 5);
    await give(second, property.blocking, true);
  });

  const grouped = async (name: keyof typeof property) => {
    const by = `groupBy=property&groupProperty=${property[name]}`;
    const { groups } = await statisticOf('ada', `projectKey=APP&${by}`);
    return groups.map(({ label, key, count }) => [label ?? key, count]);
  };

  it('group by a list, a multiple choice, a person or a box, issues without a value counted too', async () => {
    expect(await grouped('version')).toStrictEqual([
      ['1.3', 2],
      [null, 1],
    ]);
    // An issue with two platforms counts in both.
    expect(await grouped('platforms')).toStrictEqual([
      ['iOS', 2],
      ['Android', 1],
      [null, 1],
    ]);
    expect(await grouped('owner')).toStrictEqual([
      [null, 2],
      ['Ada Lovelace', 1],
    ]);
    expect(await grouped('blocking')).toStrictEqual([
      [null, 2],
      ['true', 1],
    ]);
  });

  it('add up or average a number property, issues without it left out', async () => {
    const measured = (measure: string, more = '') =>
      statisticOf('ada', `projectKey=APP&measure=${measure}&property=${property.estimate}${more}`);

    expect(await measured('sum')).toMatchObject({ count: 2, value: 8 });
    expect(await measured('average')).toMatchObject({ count: 2, value: 4 });
    const byPlatform = await measured(
      'sum',
      `&groupBy=property&groupProperty=${property.platforms}`,
    );
    expect(byPlatform.groups.map(({ label, value }) => [label, value])).toStrictEqual([
      ['iOS', 8],
      ['Android', 3],
    ]);
    // Across projects too, the property being the instance's.
    expect(await statisticOf('ada', `measure=sum&property=${property.estimate}`)).toMatchObject({
      value: 8,
    });
  });

  it('filter by priority and assignee', async () => {
    const urgent = await statisticOf('ada', `projectKey=WEB&priority=${URGENT}`);
    const mine = await statisticOf('grace', 'projectKey=WEB&assignee=me');
    const unassigned = await statisticOf('ada', 'projectKey=WEB&assignee=none');
    const hers = await statisticOf('ada', `projectKey=WEB&assignee=${ids.grace}`);

    expect([urgent.count, mine.count, unassigned.count, hers.count]).toStrictEqual([1, 1, 3, 1]);
  });

  it('refuse a property that cannot be counted, or one the question does not fit', async () => {
    const refused = async (query: string) => {
      const response = await call('GET', `/api/v1/statistics?projectKey=APP&${query}`, 'ada');
      return response.statusCode === 400
        ? apiErrorSchema.parse(response.json()).error.code
        : response.statusCode;
    };

    // A text groups nothing; a list adds up to nothing; a number groups nothing.
    for (const query of [
      `groupBy=property&groupProperty=${property.notes}`,
      `measure=sum&property=${property.version}`,
      `groupBy=property&groupProperty=${property.estimate}`,
    ]) {
      expect(await refused(query), query).toBe('PROPERTY_NOT_FOUND');
    }
    for (const query of [
      'measure=sum',
      `measure=count&property=${property.estimate}`,
      'groupBy=property',
      `groupBy=status&groupProperty=${property.version}`,
    ]) {
      expect(await refused(query), query).toBe('VALIDATION_FAILED');
    }
  });

  it('take a project’s own property in that project only', async () => {
    const created = await call('POST', '/api/v1/projects/APP/properties', 'ada', {
      type: 'list',
      name: 'Store',
      shownInList: false,
      askedAtCreation: false,
      required: false,
      options: [{ name: 'Play', color: 'green' }],
    });
    expect(created.statusCode, created.body).toBe(201);
    const by = `groupBy=property&groupProperty=${(created.json() as { id: string }).id}`;
    const asked = async (scope: string) =>
      (await call('GET', `/api/v1/statistics?${scope}${by}`, 'ada')).statusCode;
    const fields = async (query: string) =>
      statisticFieldsResponseSchema
        .parse((await call('GET', `/api/v1/statistics/fields${query}`, 'ada')).json())
        .properties.map(({ name }) => name);

    expect([
      await asked('projectKey=APP&'),
      await asked(''),
      await asked('projectKey=WEB&'),
    ]).toStrictEqual([200, 400, 400]);
    expect(await fields('?projectKey=APP')).toStrictEqual([
      'Version',
      'Platforms',
      'Owner',
      'Blocking',
      'Estimate',
      'Store',
    ]);
    expect(await fields('')).not.toContain('Store');
    expect(await fields('')).not.toContain('Notes');
  });
});

describe('the projects one sees statistics in', () => {
  const projectsOf = async (who: Person, query = '') => {
    const response = await call('GET', `/api/v1/statistics/projects?${query}`, who);
    expect(response.statusCode, response.body).toBe(200);
    return statisticProjectsResponseSchema.parse(response.json());
  };
  const keys = async (who: Person, query = '') =>
    (await projectsOf(who, query)).projects.map(({ key }) => key);

  // APP was made above, for a property of its own.
  it('are listed by name, archived ones aside, to those who reach them', async () => {
    expect(await projectsOf('ada')).toStrictEqual({
      projects: [
        { key: 'APP', name: 'App' },
        { key: 'OPS', name: 'Operations' },
        { key: 'WEB', name: 'Website' },
      ],
      more: false,
    });
    expect(await keys('grace')).toStrictEqual(['WEB']);
  });

  it('are searched by key or name', async () => {
    expect(await keys('ada', 'search=opera')).toStrictEqual(['OPS']);
    expect(await keys('ada', 'search=web')).toStrictEqual(['WEB']);
    expect(await keys('ada', 'search=nothing')).toStrictEqual([]);
    // A wildcard is a character like another.
    expect(await keys('ada', 'search=%25')).toStrictEqual([]);
  });

  it('answer the project already chosen, archived or out of the search, when it is reached', async () => {
    expect(await keys('ada', 'include=OLD')).toStrictEqual(['APP', 'OPS', 'WEB', 'OLD']);
    expect(await keys('ada', 'search=opera&include=WEB')).toStrictEqual(['OPS', 'WEB']);
    expect(await keys('ada', 'include=WEB')).toStrictEqual(['APP', 'OPS', 'WEB']);
    // Neither one out of reach, nor one that does not exist.
    expect(await keys('grace', 'include=OPS')).toStrictEqual(['WEB']);
    expect(await keys('grace', 'include=NOPE')).toStrictEqual(['WEB']);
  });

  it('stop at fifty, and say that more match', async () => {
    const { projects, users } = schema;
    const [ada] = await context.database.db.select().from(users).where(eq(users.id, ids.ada));
    expect(ada).toBeDefined();
    const made = await context.database.db
      .insert(projects)
      .values(
        Array.from({ length: 50 }, (_, at) => ({
          key: `MANY${String(at).padStart(2, '0')}`,
          name: `Many ${String(at).padStart(2, '0')}`,
        })),
      )
      .returning({ id: projects.id });

    const answered = await projectsOf('ada');
    expect(answered.projects).toHaveLength(50);
    expect(answered.more).toBe(true);
    expect((await projectsOf('ada', 'search=many 4')).more).toBe(false);
    // Still answered past the first fifty.
    expect(await keys('ada', 'include=WEB')).toHaveLength(51);

    for (const { id } of made) {
      await context.database.db.delete(projects).where(eq(projects.id, id));
    }
  });

  it('are kept from those who see statistics nowhere', async () => {
    expect((await call('GET', '/api/v1/statistics/projects', 'rita')).statusCode).toBe(403);
    expect((await call('GET', '/api/v1/statistics/projects?include=web', 'ada')).statusCode).toBe(
      400,
    );
    const anonymous = await app.inject({ method: 'GET', url: '/api/v1/statistics/projects' });
    expect(anonymous.statusCode).toBe(401);
  });
});

describe('the charts of one’s statistics', () => {
  const bars = (title: string, projectKey: string | null = null) => ({
    title,
    projectKey,
    shape: 'bars',
    question: { measure: 'count', groupBy: 'status', state: 'open' },
  });
  const save = (who: Person, widgets: object[]) =>
    call('PUT', '/api/v1/statistics/dashboard', who, { widgets });
  const dashboardOf = async (who: Person) =>
    statisticDashboardResponseSchema.parse(
      (await call('GET', '/api/v1/statistics/dashboard', who)).json(),
    ).widgets;

  it('are none at first, then one’s own, whole and in order', async () => {
    expect(await dashboardOf('grace')).toStrictEqual([]);

    const saved = await save('grace', [
      bars('By status'),
      { title: ' Open ', projectKey: 'WEB', shape: 'number', question: { state: 'open' } },
    ]);

    expect(saved.statusCode, saved.body).toBe(204);
    expect(await dashboardOf('grace')).toMatchObject([
      { title: 'By status', project: null, lost: false, shape: 'bars' },
      {
        title: 'Open',
        project: { key: 'WEB', name: 'Website' },
        lost: false,
        shape: 'number',
        question: { measure: 'count', state: 'open' },
      },
    ]);
    // Each their own.
    expect(await dashboardOf('ada')).toStrictEqual([]);
    expect((await save('grace', [bars('Only one')])).statusCode).toBe(204);
    expect((await dashboardOf('grace')).map(({ title }) => title)).toStrictEqual(['Only one']);
    expect((await save('grace', [])).statusCode).toBe(204);
    expect(await dashboardOf('grace')).toStrictEqual([]);
  });

  it('take the size of their shape, or the one given', async () => {
    const saved = await save('grace', [
      bars('By status'),
      { title: 'Open', projectKey: null, shape: 'number', question: {} },
      { title: 'Flow', projectKey: null, shape: 'flow', question: {} },
      { ...bars('Wide and tall'), width: 12, height: 7 },
      { ...bars('Standing'), shape: 'columns' },
      { ...bars('A ring'), shape: 'donut' },
      { title: 'A line', projectKey: null, shape: 'line', question: { groupBy: 'closedWeek' } },
    ]);

    expect(saved.statusCode, saved.body).toBe(204);
    expect(
      (await dashboardOf('grace')).map(({ shape, width, height }) => [shape, width, height]),
    ).toStrictEqual([
      ['bars', 6, 4],
      ['number', 6, 2],
      ['flow', 12, 4],
      ['bars', 12, 7],
      ['columns', 6, 4],
      ['donut', 6, 4],
      ['line', 12, 4],
    ]);
    for (const size of [
      { width: 1 },
      { width: 13 },
      { height: 1 },
      { height: 13 },
      { width: 2.5 },
    ]) {
      const refused = await save('grace', [{ ...bars('Out of the grid'), ...size }]);
      expect(refused.statusCode, JSON.stringify(size)).toBe(400);
    }
    expect((await save('grace', [])).statusCode).toBe(204);
  });

  it('stay the same charts when saved again with their ids', async () => {
    expect((await save('grace', [bars('First'), bars('Second')])).statusCode).toBe(204);
    const [first, second] = await dashboardOf('grace');
    expect((await save('ada', [bars('Ada’s own')])).statusCode).toBe(204);
    const [adas] = await dashboardOf('ada');

    // Moved, resized, one added; an id sent twice and another person's are new charts.
    const again = await save('grace', [
      { ...bars('Second'), id: second?.id, width: 3 },
      bars('Third'),
      { ...bars('First'), id: first?.id },
      { ...bars('First again'), id: first?.id },
      { ...bars('Not mine'), id: adas?.id },
    ]);

    expect(again.statusCode, again.body).toBe(204);
    const after = await dashboardOf('grace');
    expect(after.map(({ title, width }) => [title, width])).toStrictEqual([
      ['Second', 3],
      ['Third', 6],
      ['First', 6],
      ['First again', 6],
      ['Not mine', 6],
    ]);
    expect([after[0]?.id, after[2]?.id]).toStrictEqual([second?.id, first?.id]);
    expect(new Set(after.map(({ id }) => id)).size).toBe(5);
    // Ada's chart is still hers, untouched.
    expect(await dashboardOf('ada')).toMatchObject([{ id: adas?.id, title: 'Ada’s own' }]);
    expect((await save('grace', [])).statusCode).toBe(204);
    expect((await save('ada', [])).statusCode).toBe(204);
  });

  it('refuse a chart that could not be asked', async () => {
    const question = { measure: 'count', state: 'all' };
    const refusals: [object, number][] = [
      // Out of reach, or made of what its scope does not have.
      [bars('Elsewhere', 'OPS'), 404],
      [bars('Unknown', 'NOPE'), 404],
      [{ ...bars('A figure grouped'), shape: 'number' }, 400],
      [{ title: 'Bars of nothing', projectKey: null, shape: 'bars', question }, 400],
      [{ ...bars('A shape of before'), shape: 'weeks' }, 400],
      [{ ...bars('A line of statuses'), shape: 'line' }, 400],
      [
        {
          ...bars('A ring of times'),
          shape: 'donut',
          question: { measure: 'resolutionTime', groupBy: 'status' },
        },
        400,
      ],
      [bars('  '), 400],
      [bars('x'.repeat(81)), 400],
      [
        {
          title: 'Unknown property',
          projectKey: null,
          shape: 'number',
          question: { measure: 'sum', property: '01a1569b-9900-7000-8000-00000000dead' },
        },
        400,
      ],
    ];
    for (const [widget, status] of refusals) {
      expect((await save('grace', [widget])).statusCode, JSON.stringify(widget)).toBe(status);
    }
    const many = Array.from({ length: 31 }, (_, at) => bars(`Chart ${at}`));
    expect((await save('grace', many)).statusCode).toBe(400);
    expect((await save('grace', many.slice(0, 30))).statusCode).toBe(204);
    expect(await dashboardOf('grace')).toHaveLength(30);
    expect((await save('grace', [])).statusCode).toBe(204);
  });

  it('are kept from those who see statistics nowhere', async () => {
    expect((await save('rita', [bars('By status')])).statusCode).toBe(403);
    expect((await call('GET', '/api/v1/statistics/fields', 'rita')).statusCode).toBe(403);
    const anonymous = await app.inject({ method: 'GET', url: '/api/v1/statistics/dashboard' });
    expect(anonymous.statusCode).toBe(401);
  });

  it('say when their project went out of reach, without naming it', async () => {
    expect((await save('grace', [bars('Website by status', 'WEB')])).statusCode).toBe(204);
    await context.database.db
      .delete(schema.projectMembers)
      .where(eq(schema.projectMembers.userId, ids.grace));

    expect(await dashboardOf('grace')).toMatchObject([
      { title: 'Website by status', project: null, lost: true },
    ]);
  });
});
