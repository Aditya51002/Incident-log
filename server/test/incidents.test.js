import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import app from '../src/app.js';
import Incident from '../src/models/Incident.js';

let mongo;
let server;
let baseUrl;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(() => Incident.deleteMany());

async function request(method, path, body) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: typeof body === 'string' || body === undefined ? body : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

const api = (method, path = '', body) => request(method, `/api/incidents${path}`, body);

const valid = { title: 'Payments failing', service: 'Checkout', severity: 'High' };

async function create(fields) {
  const response = await api('POST', '', { ...valid, ...fields });
  assert.equal(response.status, 201);
  return response.body;
}

const move = (id, status, rootCause) => api('PATCH', `/${id}/status`, { status, rootCause });

async function createResolved(fields) {
  const { _id } = await create(fields);
  await move(_id, 'Investigating');
  const response = await move(_id, 'Resolved', 'Connection pool too small');
  assert.equal(response.status, 200);
  return response.body;
}

describe('create', () => {
  test('trims text and always starts Open', async () => {
    const incident = await create({
      title: '  Payments failing  ',
      assignee: ' Aditya ',
      status: 'Resolved',
      resolvedAt: new Date(),
      timeline: [{ text: 'forged' }],
      rootCause: 'forged',
    });
    assert.equal(incident.title, 'Payments failing');
    assert.equal(incident.assignee, 'Aditya');
    assert.equal(incident.description, '');
    assert.equal(incident.status, 'Open');
    assert.equal(incident.resolvedAt, null);
    assert.equal(incident.rootCause, '');
    assert.deepEqual(incident.timeline, []);
  });

  test('rejects missing and space-only required fields', async () => {
    for (const field of ['title', 'service', 'severity']) {
      for (const value of [undefined, '   ']) {
        const response = await api('POST', '', { ...valid, [field]: value });
        assert.equal(response.status, 400, `${field}=${JSON.stringify(value)}`);
        assert.equal(typeof response.body.error, 'string');
      }
    }
  });

  test('rejects an invalid severity, a too long title and a wrong type', async () => {
    for (const fields of [{ severity: 'Urgent' }, { title: 'x'.repeat(121) }, { title: { a: 1 } }]) {
      assert.equal((await api('POST', '', { ...valid, ...fields })).status, 400);
    }
  });

  test('enforces the text length limits', async () => {
    for (const [field, max] of [['service', 80], ['assignee', 80], ['description', 2000]]) {
      assert.equal((await api('POST', '', { ...valid, [field]: 'x'.repeat(max + 1) })).status, 400, `${field} over`);
      assert.equal((await api('POST', '', { ...valid, [field]: 'x'.repeat(max) })).status, 201, `${field} at limit`);
    }
  });

  test('treats a missing body as an empty object', async () => {
    const response = await api('POST');
    assert.equal(response.status, 400);
    for (const message of ['Title is required', 'Service is required', 'Severity is required']) {
      assert.ok(response.body.error.includes(message), message);
    }
  });
});

describe('list and stats', () => {
  test('lists newest first and filters by status and severity', async () => {
    await create({ title: 'first', severity: 'Low' });
    const second = await create({ title: 'second' });
    await move(second._id, 'Investigating');

    const titles = async (query) => (await api('GET', query)).body.map((incident) => incident.title);
    assert.deepEqual(await titles(''), ['second', 'first']);
    assert.deepEqual(await titles('?status=Open'), ['first']);
    assert.deepEqual(await titles('?severity=High'), ['second']);
    assert.deepEqual(await titles('?status=Open&severity=High'), []);
  });

  test('rejects invalid filters', async () => {
    for (const query of ['?status=Closed', '?severity=', '?status=Open&status=Resolved']) {
      assert.equal((await api('GET', query)).status, 400, query);
    }
  });

  test('has zero counts and a null average when there is nothing', async () => {
    const response = await api('GET', '/stats');
    assert.deepEqual(response.body, {
      openBySeverity: { Low: 0, Medium: 0, High: 0, Critical: 0 },
      averageResolveMs: null,
    });
  });

  test('counts unresolved incidents and averages the time to resolve', async () => {
    await create({ severity: 'Medium' });
    const investigating = await create({ severity: 'Medium' });
    await move(investigating._id, 'Investigating');

    for (const minutes of [60, 120]) {
      const { _id } = await createResolved();
      // Fixed dates, written past Mongoose, so the average is exact.
      await Incident.collection.updateOne(
        { _id: new mongoose.Types.ObjectId(_id) },
        { $set: { createdAt: new Date(0), resolvedAt: new Date(minutes * 60_000) } },
      );
    }

    const response = await api('GET', '/stats');
    assert.deepEqual(response.body, {
      openBySeverity: { Low: 0, Medium: 2, High: 0, Critical: 0 },
      averageResolveMs: 90 * 60_000,
    });
  });
});

describe('one incident', () => {
  test('returns it', async () => {
    const { _id } = await create();
    const response = await api('GET', `/${_id}`);
    assert.equal(response.status, 200);
    assert.equal(response.body._id, _id);
  });

  test('returns 404 for unknown ids, malformed ids and unknown routes', async () => {
    const unknown = new mongoose.Types.ObjectId();
    for (const [method, path, body] of [
      ['GET', `/${unknown}`],
      ['GET', '/not-an-id'],
      ['PATCH', `/${unknown}`, {}],
      ['POST', '/not-an-id/notes', { text: 'hi' }],
      ['PATCH', `/${unknown}/status`, { status: 'Investigating' }],
    ]) {
      assert.equal((await api(method, path, body)).status, 404, `${method} ${path}`);
    }
    assert.equal((await request('GET', '/api/nothing')).status, 404);
  });

  test('edits fields but ignores status, resolvedAt and timeline', async () => {
    const { _id } = await create();
    const response = await api('PATCH', `/${_id}`, {
      title: 'New title',
      status: 'Resolved',
      resolvedAt: new Date(),
      timeline: [{ text: 'forged' }],
    });
    assert.equal(response.status, 200);
    assert.equal(response.body.title, 'New title');
    assert.equal(response.body.status, 'Open');
    assert.equal(response.body.resolvedAt, null);
    assert.deepEqual(response.body.timeline, []);
  });

  test('rejects emptying a required field on edit', async () => {
    const { _id } = await create();
    assert.equal((await api('PATCH', `/${_id}`, { title: '  ' })).status, 400);
  });

  test('adds a note at any status', async () => {
    const { _id } = await createResolved();
    const response = await api('POST', `/${_id}/notes`, { text: '  Limit reached  ' });
    assert.equal(response.status, 201);
    assert.equal(response.body.timeline[0].text, 'Limit reached');
    assert.ok(response.body.timeline[0].createdAt);
  });

  test('rejects an invalid severity on edit', async () => {
    const { _id } = await create();
    assert.equal((await api('PATCH', `/${_id}`, { severity: 'Urgent' })).status, 400);
  });

  test('rejects a note over 2000 characters', async () => {
    const { _id } = await create();
    assert.equal((await api('POST', `/${_id}/notes`, { text: 'x'.repeat(2001) })).status, 400);
  });

  test('rejects missing and space-only notes', async () => {
    const { _id } = await create();
    for (const body of [{}, { text: '   ' }]) {
      assert.equal((await api('POST', `/${_id}/notes`, body)).status, 400);
    }
  });
});

describe('status', () => {
  test('goes Open -> Investigating -> Resolved and sets resolvedAt', async () => {
    const incident = await createResolved();
    assert.equal(incident.status, 'Resolved');
    assert.equal(incident.rootCause, 'Connection pool too small');
    assert.ok(Date.parse(incident.resolvedAt) >= Date.parse(incident.createdAt));
  });

  test('accepts a root cause saved earlier', async () => {
    const { _id } = await create();
    await move(_id, 'Investigating');
    await api('PATCH', `/${_id}`, { rootCause: 'Disk full' });
    assert.equal((await move(_id, 'Resolved')).status, 200);
  });

  test('rejects skipped, backward, repeated and unknown moves', async () => {
    const open = await create();
    for (const status of ['Resolved', 'Open', 'Closed', undefined]) {
      assert.equal((await move(open._id, status, 'cause')).status, 400, `Open -> ${status}`);
    }
    const resolved = await createResolved();
    for (const status of ['Open', 'Investigating', 'Resolved']) {
      assert.equal((await move(resolved._id, status)).status, 400, `Resolved -> ${status}`);
    }
  });

  test('rejects resolving without a root cause', async () => {
    const { _id } = await create();
    await move(_id, 'Investigating');
    for (const rootCause of [undefined, '   ', null]) {
      assert.equal((await move(_id, 'Resolved', rootCause)).status, 400);
    }
    assert.equal((await api('GET', `/${_id}`)).body.status, 'Investigating');
  });

  test('rejects a root cause over 2000 characters when resolving', async () => {
    const { _id } = await create();
    await move(_id, 'Investigating');
    assert.equal((await move(_id, 'Resolved', 'x'.repeat(2001))).status, 400);
    assert.equal((await api('GET', `/${_id}`)).body.status, 'Investigating');
  });

  test('lets a resolved root cause be edited but not emptied', async () => {
    const { _id } = await createResolved();
    for (const rootCause of ['', '   ', null]) {
      assert.equal((await api('PATCH', `/${_id}`, { rootCause })).status, 400);
    }
    const response = await api('PATCH', `/${_id}`, { rootCause: 'Better explanation' });
    assert.equal(response.body.rootCause, 'Better explanation');
  });
});

describe('errors', () => {
  test('returns 400 for malformed JSON', async () => {
    const response = await api('POST', '', '{"title":');
    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'Malformed JSON');
  });

  test('keeps the status of other parser errors', async () => {
    const response = await api('POST', '', { ...valid, description: 'x'.repeat(200_000) });
    assert.equal(response.status, 413);
  });

  test('returns 409 when the incident changed during a save', async (t) => {
    const { _id } = await create();
    const stale = await Incident.findById(_id);
    await api('POST', `/${_id}/notes`, { text: 'someone else' });
    t.mock.method(Incident, 'findById', async () => stale);

    const response = await api('PATCH', `/${_id}`, { title: 'Overwrite' });
    assert.equal(response.status, 409);
  });

  test('returns 500 without revealing details', async (t) => {
    t.mock.method(Incident, 'find', () => {
      throw new Error('secret database detail');
    });
    const log = t.mock.method(console, 'error', () => {});

    const response = await api('GET');
    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: 'Something went wrong' });
    assert.equal(log.mock.callCount(), 1);
  });
});
