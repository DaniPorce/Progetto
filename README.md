# Movie Request Manager

Applicazione Node.js per la registrazione degli utenti, l'invio delle richieste di film e la gestione amministrativa.

## Stack

- Node.js 22 e Express
- SQLite
- Sessioni Express
- bcrypt
- Helmet
- Docker
- Node test runner e Supertest

## Avvio locale

```bash
npm ci
cp .env.example .env
npm start
```

Variabili principali:

- `PORT`: porta HTTP, default `3000`
- `DB_PATH`: percorso del database SQLite
- `SESSION_SECRET`: segreto delle sessioni; obbligatorio in produzione

Il database viene inizializzato automaticamente. Le password esistenti in testo semplice vengono convertite al primo login riuscito.

## Test

```bash
npm run check
npm test
```

## Docker

```bash
docker build -t movie-request-manager .
docker run --rm -p 3000:3000 \
  -e SESSION_SECRET="$(openssl rand -hex 32)" \
  -v movie-request-data:/app/data \
  movie-request-manager
```
