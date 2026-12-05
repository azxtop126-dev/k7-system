const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');
fs.mkdirSync(path.join(__dirname, '..', 'data'), { recursive: true });
const db = new DatabaseSync(path.join(__dirname, '..', 'data', 'k7.db'));
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
CREATE TABLE IF NOT EXISTS settings (guild_id TEXT PRIMARY KEY, data TEXT NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS texts (guild_id TEXT, cmd TEXT, text TEXT, PRIMARY KEY (guild_id, cmd));
CREATE TABLE IF NOT EXISTS warns (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, user_id TEXT, mod_id TEXT, reason TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS tickets (channel_id TEXT PRIMARY KEY, guild_id TEXT, user_id TEXT, category TEXT, claimed_by TEXT, created_at INTEGER, closed INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS backups (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, name TEXT, data TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS suggestions (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT, message_id TEXT, user_id TEXT, text TEXT, status TEXT DEFAULT 'pending', note TEXT);
CREATE TABLE IF NOT EXISTS sugg_votes (sid INTEGER, user_id TEXT, vote INTEGER, PRIMARY KEY (sid, user_id));
`);

// ---- settings / texts / warns ----
const getSettings = (g) => {
  const r = db.prepare('SELECT data FROM settings WHERE guild_id=?').get(g);
  return r ? JSON.parse(r.data) : {};
};
const setSettings = (g, patch) => {
  const next = { ...getSettings(g), ...patch };
  db.prepare('INSERT INTO settings (guild_id,data) VALUES (?,?) ON CONFLICT(guild_id) DO UPDATE SET data=excluded.data')
    .run(g, JSON.stringify(next));
  return next;
};
const getText = (g, cmd) => db.prepare('SELECT text FROM texts WHERE guild_id=? AND cmd=?').get(g, cmd)?.text ?? null;
const setText = (g, cmd, text) => db.prepare('INSERT INTO texts (guild_id,cmd,text) VALUES (?,?,?) ON CONFLICT(guild_id,cmd) DO UPDATE SET text=excluded.text').run(g, cmd, text);
const resetText = (g, cmd) => db.prepare('DELETE FROM texts WHERE guild_id=? AND cmd=?').run(g, cmd);
const addWarn = (g, u, m, r) => db.prepare('INSERT INTO warns (guild_id,user_id,mod_id,reason,at) VALUES (?,?,?,?,?)').run(g, u, m, r, Date.now());
const getWarns = (g, u) => db.prepare('SELECT * FROM warns WHERE guild_id=? AND user_id=? ORDER BY id').all(g, u);
const clearWarns = (g, u) => db.prepare('DELETE FROM warns WHERE guild_id=? AND user_id=?').run(g, u).changes;

// ---- tickets ----
const ticketAdd = (ch, g, u, cat) => db.prepare('INSERT INTO tickets (channel_id,guild_id,user_id,category,created_at) VALUES (?,?,?,?,?)').run(ch, g, u, cat, Date.now());
const ticketGet = (ch) => db.prepare('SELECT * FROM tickets WHERE channel_id=?').get(ch);
const ticketCountOpen = (g, u) => db.prepare('SELECT COUNT(*) AS n FROM tickets WHERE guild_id=? AND user_id=? AND closed=0').get(g, u).n;
const ticketClaim = (ch, u) => db.prepare('UPDATE tickets SET claimed_by=? WHERE channel_id=?').run(u, ch);
const ticketClose = (ch) => db.prepare('UPDATE tickets SET closed=1 WHERE channel_id=?').run(ch);

// ---- backups ----
const backupAdd = (g, name, data) => Number(db.prepare('INSERT INTO backups (guild_id,name,data,at) VALUES (?,?,?,?)').run(g, name, JSON.stringify(data), Date.now()).lastInsertRowid);
const backupList = (g) => db.prepare('SELECT id,name,at FROM backups WHERE guild_id=? ORDER BY id DESC LIMIT 25').all(g);
const backupGet = (g, id) => { const r = db.prepare('SELECT * FROM backups WHERE guild_id=? AND id=?').get(g, id); return r ? { ...r, data: JSON.parse(r.data) } : null; };
const backupDelete = (g, id) => db.prepare('DELETE FROM backups WHERE guild_id=? AND id=?').run(g, id).changes;

// ---- suggestions ----
const suggAdd = (g, ch, u, text) => Number(db.prepare('INSERT INTO suggestions (guild_id,channel_id,user_id,text) VALUES (?,?,?,?)').run(g, ch, u, text).lastInsertRowid);
const suggGet = (id) => db.prepare('SELECT * FROM suggestions WHERE id=?').get(id);
const suggSetMsg = (id, msg) => db.prepare('UPDATE suggestions SET message_id=? WHERE id=?').run(msg, id);
const suggSetStatus = (id, status, note) => db.prepare('UPDATE suggestions SET status=?, note=? WHERE id=?').run(status, note || null, id);
const suggVote = (sid, u, vote) => {
  const cur = db.prepare('SELECT vote FROM sugg_votes WHERE sid=? AND user_id=?').get(sid, u);
  if (cur && cur.vote === vote) db.prepare('DELETE FROM sugg_votes WHERE sid=? AND user_id=?').run(sid, u);
  else db.prepare('INSERT INTO sugg_votes (sid,user_id,vote) VALUES (?,?,?) ON CONFLICT(sid,user_id) DO UPDATE SET vote=excluded.vote').run(sid, u, vote);
};
const suggCounts = (sid) => {
  const r = db.prepare('SELECT SUM(vote=1) AS up, SUM(vote=-1) AS down FROM sugg_votes WHERE sid=?').get(sid);
  return { up: Number(r.up || 0), down: Number(r.down || 0) };
};

module.exports = {
  getSettings, setSettings, getText, setText, resetText, addWarn, getWarns, clearWarns,
  ticketAdd, ticketGet, ticketCountOpen, ticketClaim, ticketClose,
  backupAdd, backupList, backupGet, backupDelete,
  suggAdd, suggGet, suggSetMsg, suggSetStatus, suggVote, suggCounts,
};
