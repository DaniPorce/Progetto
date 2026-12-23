'use strict';

const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const crypto = require('crypto');
const Dao = require('./dao');

function text(value, maxLength = 200) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) return null;
  return normalized;
}

async function createApp(options = {}) {
  const app = express();
  const dao = new Dao(options.dbPath || process.env.DB_PATH || path.join(__dirname, 'project.db'));
  await dao.initialize();

  const secret = options.sessionSecret || process.env.SESSION_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    await dao.close();
    throw new Error('SESSION_SECRET is required in production');
  }

  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(morgan(process.env.NODE_ENV === 'test' ? 'tiny' : 'combined'));
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false }));
  app.use(express.static(path.join(__dirname, 'public')));
  app.use(session({
    secret: secret || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 24 * 60 * 60 * 1000,
    },
  }));

  function requireRole(role) {
    return (request, response, next) => {
      if (!request.session.user || request.session.user.role !== role) {
        return response.status(401).json({ message: 'Autenticazione richiesta' });
      }
      return next();
    };
  }

  app.post('/api/adminLogin', async (request, response, next) => {
    try {
      const nome = text(request.body.username);
      const id = Number(request.body.password);
      if (!nome || !Number.isInteger(id)) {
        return response.status(401).json({ message: 'Credenziali non valide' });
      }
      const admin = await dao.getAdmin(nome, id);
      if (!admin) return response.status(401).json({ message: 'Credenziali non valide' });
      request.session.regenerate((error) => {
        if (error) return next(error);
        request.session.user = admin;
        return request.session.save(() => response.json(admin.nome));
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/userLogin', async (request, response, next) => {
    try {
      const email = text(request.body.username, 254);
      const password = text(request.body.password, 128);
      if (!email || !password) {
        return response.status(401).json({ message: 'Credenziali non valide' });
      }
      const user = await dao.getUser(email, password);
      if (!user) return response.status(401).json({ message: 'Credenziali non valide' });
      request.session.regenerate((error) => {
        if (error) return next(error);
        request.session.user = user;
        return request.session.save(() => response.json(user.nome));
      });
    } catch (error) {
      return next(error);
    }
  });

  app.delete('/api/session/current', (request, response) => {
    request.session.destroy(() => response.status(204).end());
  });

  app.post('/register', async (request, response, next) => {
    try {
      const nome = text(request.body.nome, 100);
      const cognome = text(request.body.cognome, 100);
      const email = text(request.body.email, 254);
      const psw = text(request.body.psw, 128);
      if (!nome || !cognome || !email || !psw || !email.includes('@')) {
        return response.status(400).json({ message: 'Dati registrazione non validi' });
      }
      await dao.createUser({ nome, cognome, email, psw });
      return response.status(201).json({ message: 'Registrazione completata' });
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT') {
        return response.status(409).json({ message: 'Email già registrata' });
      }
      return next(error);
    }
  });

  app.post('/userPost', requireRole('user'), async (request, response, next) => {
    try {
      const citta = text(request.body.citta, 100);
      const via = text(request.body.via, 100);
      const descrizione = text(request.body.descrizione, 500);
      const stato = 'Pendente';
      if (!citta || !via || !descrizione) {
        return response.status(400).json({ message: 'Dati richiesta non validi' });
      }
      await dao.createRequest({
        citta,
        via,
        descrizione,
        stato,
        userEmail: request.session.user.email,
      });
      return response.status(201).end();
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT') {
        return response.status(409).json({ message: 'Richiesta già presente' });
      }
      return next(error);
    }
  });

  app.put('/comuneUpdate', requireRole('admin'), async (request, response, next) => {
    try {
      const citta = text(request.body.citta, 100);
      const via = text(request.body.via, 100);
      const stato = text(request.body.stato, 20);
      if (!citta || !via || !stato) {
        return response.status(400).json({ message: 'Dati aggiornamento non validi' });
      }
      const result = await dao.updateRequest({ citta, via, stato });
      if (result.changes === 0) return response.status(404).json({ message: 'Richiesta non trovata' });
      return response.status(200).end();
    } catch (error) {
      if (error.message === 'Stato non valido') {
        return response.status(400).json({ message: error.message });
      }
      return next(error);
    }
  });

  app.get('/api/userRequests', requireRole('user'), async (request, response, next) => {
    try {
      return response.json(await dao.getRequests());
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/indexRequests', async (request, response, next) => {
    try {
      return response.json(await dao.getIndexRequests());
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/adminRequests', requireRole('admin'), async (request, response, next) => {
    try {
      return response.json(await dao.getAdminRequests());
    } catch (error) {
      return next(error);
    }
  });

  app.get('/indexSearch', async (request, response, next) => {
    try {
      const citta = text(request.query.citta, 100);
      const via = text(request.query.via, 100);
      if (!citta || !via) return response.status(400).json({ message: 'Parametri non validi' });
      return response.json(await dao.getIndexSearchRequest({ citta, via }));
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/health', (request, response) => response.json({ status: 'ok' }));

  app.get('/{*splat}', (request, response) =>
    response.sendFile(path.join(__dirname, 'public', 'index.html')),
  );

  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error);
    console.error(error);
    return response.status(500).json({ message: 'Errore interno del server' });
  });

  app.locals.dao = dao;
  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createApp()
    .then((app) => app.listen(port, () => console.log(`Server listening on port ${port}`)))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { createApp };
