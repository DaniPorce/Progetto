'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const path = require('path');
const fs = require('fs');
const supertest = require('supertest');
const { createApp } = require('../server');

async function setup() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'movie-app-'));
  const dbPath = path.join(directory, 'test.db');
  const app = await createApp({ dbPath, sessionSecret: 'test-secret-test-secret-test-secret' });
  await app.locals.dao.run(
    'INSERT INTO admin (nome, id) VALUES (?, ?)',
    ['Admin', 1234],
  );
  return { app, directory, close: () => app.locals.dao.close() };
}

test('health endpoint returns ok', async () => {
  const context = await setup();
  const response = await supertest(context.app).get('/api/health');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: 'ok' });
  await context.close();
});

test('register and user login create an authenticated session', async () => {
  const context = await setup();
  const agent = supertest.agent(context.app);

  const registration = await agent.post('/register').send({
    nome: 'Mario',
    cognome: 'Rossi',
    email: 'mario@example.com',
    psw: 'sicura123',
  });
  assert.equal(registration.status, 201);

  const login = await agent.post('/api/userLogin').send({
    username: 'mario@example.com',
    password: 'sicura123',
  });
  assert.equal(login.status, 200);
  assert.equal(await agent.post('/userPost').send({
    citta: 'Roma',
    via: 'Roma',
    descrizione: 'Sci-fi',
  }).then((response) => response.status), 201);

  await context.close();
});

test('user cannot access admin requests', async () => {
  const context = await setup();
  const response = await supertest(context.app).get('/api/adminRequests');
  assert.equal(response.status, 401);
  await context.close();
});

test('admin can manage requests', async () => {
  const context = await setup();
  const agent = supertest.agent(context.app);
  const login = await agent.post('/api/adminLogin').send({
    username: 'Admin',
    password: '1234',
  });
  assert.equal(login.status, 200);

  await context.app.locals.dao.createRequest({
    citta: 'Milano',
    via: 'Milano',
    descrizione: 'Drama',
  });
  const update = await agent.put('/comuneUpdate').send({
    citta: 'Milano',
    via: 'Milano',
    stato: 'Soddisfatta',
  });
  assert.equal(update.status, 200);

  await context.close();
});
