'use strict';

const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');

class Dao {
  constructor(dbPath) {
    this.db = new Database(dbPath);
  }

  initialize() {
    this.db.pragma('foreign_keys = ON');
    this.db.exec(`CREATE TABLE IF NOT EXISTS admin (
      nome TEXT NOT NULL UNIQUE,
      id INTEGER PRIMARY KEY NOT NULL
    )`);
    this.db.exec(`CREATE TABLE IF NOT EXISTS utenti (
      nome TEXT NOT NULL,
      cognome TEXT NOT NULL,
      email TEXT PRIMARY KEY NOT NULL,
      password TEXT NOT NULL
    )`);
    this.db.exec(`CREATE TABLE IF NOT EXISTS richieste (
      citta TEXT NOT NULL,
      via TEXT NOT NULL,
      descrizione TEXT NOT NULL,
      stato TEXT NOT NULL,
      PRIMARY KEY (citta, via)
    )`);

    const columns = this.db.prepare('PRAGMA table_info(richieste)').all();
    if (!columns.some((column) => column.name === 'user_email')) {
      this.db.exec('ALTER TABLE richieste ADD COLUMN user_email TEXT');
    }
  }

  run(sql, params = []) {
    return this.db.prepare(sql).run(params);
  }

  get(sql, params = []) {
    return this.db.prepare(sql).get(params);
  }

  all(sql, params = []) {
    return this.db.prepare(sql).all(params);
  }

  close() {
    this.db.close();
  }

  getRequests() {
    return this.all('SELECT citta, via, descrizione, stato FROM richieste ORDER BY rowid DESC');
  }

  getIndexRequests() {
    return this.all(
      "SELECT citta, via, descrizione, stato FROM richieste WHERE stato = 'Soddisfatta' ORDER BY rowid DESC",
    );
  }

  getAdminRequests() {
    return this.getRequests();
  }

  getIndexSearchRequest({ citta, via }) {
    return this.all(
      'SELECT citta, via, descrizione, stato FROM richieste WHERE citta = ? AND via = ?',
      [citta, via],
    );
  }

  createRequest({ citta, via, descrizione, stato = 'Pendente', userEmail }) {
    return this.run(
      'INSERT INTO richieste (citta, via, descrizione, stato, user_email) VALUES (?, ?, ?, ?, ?)',
      [citta, via, descrizione, stato, userEmail],
    );
  }

  updateRequest({ citta, via, stato }) {
    if (!['Pendente', 'Soddisfatta', 'Rifiutata'].includes(stato)) {
      throw new Error('Stato non valido');
    }
    return this.run(
      'UPDATE richieste SET stato = ? WHERE citta = ? AND via = ?',
      [stato, citta, via],
    );
  }

  getAdmin(nome, id) {
    const admin = this.get(
      'SELECT nome, id FROM admin WHERE nome = ? AND id = ?',
      [nome, id],
    );
    return admin ? { nome: admin.nome, role: 'admin' } : null;
  }

  async getUser(email, password) {
    const user = this.get(
      'SELECT nome, cognome, email, password FROM utenti WHERE email = ?',
      [email],
    );
    if (!user) return null;

    let valid = false;
    if (user.password.startsWith('$2')) {
      valid = await bcrypt.compare(password, user.password);
    } else {
      valid = password === user.password;
      if (valid) {
        this.run('UPDATE utenti SET password = ? WHERE email = ?', [
          await bcrypt.hash(password, 12),
          email,
        ]);
      }
    }
    if (!valid) return null;

    return { nome: user.nome, cognome: user.cognome, email: user.email, role: 'user' };
  }

  async createUser({ nome, cognome, email, psw }) {
    const password = await bcrypt.hash(psw, 12);
    this.run(
      'INSERT INTO utenti (nome, cognome, email, password) VALUES (?, ?, ?, ?)',
      [nome, cognome, email, password],
    );
  }

  getAdminById(nome) {
    return this.get('SELECT nome, id FROM admin WHERE nome = ?', [nome]);
  }
}

module.exports = Dao;
