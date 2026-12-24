# Gestione richieste di film

Applicazione web Node.js/Express per registrare utenti, inviare richieste di film e gestirne lo stato. I dati sono salvati in SQLite (`project.db` per impostazione predefinita).

## Requisiti

- Node.js 20 o successivo e npm.

## Avvio in locale

```bash
npm ci
npm start
```

Apri <http://localhost:3000>. Per controllare il codice e l'app:

```bash
npm run check
npm test
```

Il database viene creato all'avvio. Per salvarlo altrove, imposta `DB_PATH` prima di avviare il server. In produzione è obbligatorio configurare `SESSION_SECRET` con un valore casuale e mantenere privato il database; non inserire segreti nel repository.

## Tutorial: utente

1. Apri **Registrazione** e inserisci nome, cognome, email e password.
2. Accedi con email e password.
3. Invia una richiesta compilando titolo del film, regista e genere. Una nuova richiesta parte nello stato **Pendente**.
4. Consulta le richieste disponibili e cerca una richiesta usando titolo e regista.
5. Usa **Logout** per terminare la sessione.

Il server accetta una sola richiesta per coppia città/via nel database (nell'interfaccia questi campi rappresentano titolo e regista).

## Tutorial: amministratore

L'app non crea un amministratore predefinito. Dopo il primo avvio, crea una riga nella tabella `admin` del database con un nome e un ID numerico scelti da te. Per esempio, apri il database con SQLite e inserisci `INSERT INTO admin (nome, id) VALUES ('<nome-scelto>', <id-numerico-scelto>);`, sostituendo entrambi i segnaposto. Il login amministratore usa quel nome e quell'ID come credenziali: mantieni l'ID privato e non riutilizzare valori dimostrativi in un'installazione esposta su Internet.

Dopo l'accesso, visualizza le richieste e aggiorna lo stato a **Pendente**, **Soddisfatta** o **Rifiutata**.

## API principali

- `GET /api/health` — stato del server.
- `POST /register` — `nome`, `cognome`, `email`, `psw`.
- `POST /api/userLogin` — `username` (email), `password`.
- `POST /userPost` (utente autenticato) — `citta` (titolo), `via` (regista), `descrizione` (genere).
- `GET /api/userRequests`, `GET /api/adminRequests` — richieste per utenti/amministratori autenticati.
- `PUT /comuneUpdate` (amministratore) — `citta`, `via`, `stato`.
- `GET /indexSearch?citta=...&via=...` — ricerca per titolo e regista.

## Note

Password utente archiviate con hash. Il progetto è una base didattica: configura HTTPS, cookie e gestione del database prima di un uso pubblico. Le sessioni locali senza `SESSION_SECRET` non sono adatte alla produzione.
