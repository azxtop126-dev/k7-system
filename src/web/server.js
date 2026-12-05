const express = require('express');
const crypto = require('crypto');
const path = require('path');
const db = require('../db');
const { resolveEmoji } = require('../util');
const S = require('./schema');
const panels = require('../lib/panels');
const W = require('../lib/welcomeImage');

const DISCORD = 'https://discord.com/api/v10';
const sessions = new Map(); // sid -> { user, guilds, exp }
const hits = new Map();

const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
const setPath = (o, p, v) => { const ks = p.split('.'); let c = o; for (const k of ks.slice(0, -1)) c = c[k] = (c[k] && typeof c[k] === 'object') ? c[k] : {}; c[ks.at(-1)] = v; };
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((a) => a[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));

const isText = (c) => c && (c.type === 0 || c.type === 5);

async function validate(guild, f, v) {
  const bad = (err) => ({ err });
  switch (f.t) {
    case 'bool': return typeof v === 'boolean' ? { v } : bad('bool');
    case 'int': return Number.isInteger(v) && v >= f.min && v <= f.max ? { v } : bad(`${f.min}-${f.max}`);
    case 'str': case 'text': return typeof v === 'string' && v.length <= (f.max || 2000) ? { v } : bad('text');
    case 'select': return f.options.includes(v) ? { v } : bad('option');
    case 'channel': {
      if (!v) return { v: null };
      const c = guild.channels.cache.get(String(v));
      return c && (f.kind === 'category' ? c.type === 4 : isText(c)) ? { v: c.id } : bad('channel');
    }
    case 'channels': {
      if (!Array.isArray(v) || v.length > 100) return bad('list');
      const ids = [...new Set(v.map(String))];
      return ids.every((id) => isText(guild.channels.cache.get(id))) ? { v: ids } : bad('channel');
    }
    case 'role': return !v ? { v: null } : guild.roles.cache.has(String(v)) ? { v: String(v) } : bad('role');
    case 'roles': {
      if (!Array.isArray(v) || v.length > 100) return bad('list');
      const ids = [...new Set(v.map(String))];
      return ids.every((id) => guild.roles.cache.has(id)) ? { v: ids } : bad('role');
    }
    case 'userids': {
      if (!Array.isArray(v) || v.length > 200) return bad('list');
      const ids = [...new Set(v.map((x) => String(x).trim()).filter(Boolean))];
      return ids.every((id) => /^\d{15,25}$/.test(id)) ? { v: ids } : bad('ids');
    }
    case 'emoji': {
      if (!v) return { v: f.d === '❤️' ? '❤️' : '' };
      const e = await resolveEmoji(guild, v);
      return e ? { v: e } : bad('emoji');
    }
    case 'welcomeimage': return { v: S.normalizeImage(v) };
    case 'rules': { const r = S.normalizeRules(v); return r ? { v: r.map((x) => ({ ...x, channels: x.channels.filter((i) => isText(guild.channels.cache.get(i))), ignoreChannels: x.ignoreChannels.filter((i) => isText(guild.channels.cache.get(i))), ignoreRoles: x.ignoreRoles.filter((i) => guild.roles.cache.has(i)) })) } : bad('rules'); }
    case 'categories': {
      if (!Array.isArray(v) || v.length > 25) return bad('list');
      const old = db.getSettings(guild.id).ticket?.categories || [];
      const out = [];
      for (const x of v) {
        if (!x || typeof x.label !== 'string' || !x.label.trim() || x.label.length > 80) return bad('label');
        const desc = typeof x.description === 'string' ? x.description.slice(0, 90) : '';
        let emoji = null;
        if (x.emoji) { emoji = await resolveEmoji(guild, x.emoji); if (!emoji) return bad(`emoji: ${x.emoji}`); }
        const id = old.find((o) => o.id === x.id)?.id || `c${Date.now().toString(36)}${out.length}`;
        out.push({ id, label: x.label.trim(), description: desc || null, emoji });
      }
      return { v: out };
    }
  }
  return bad('type');
}

async function applyModule(guild, mod, body) {
  const fields = S.fields[mod];
  const cur = db.getSettings(guild.id)[mod] || {};
  const errors = [];
  for (const f of fields) {
    if (!(f.k in body)) continue;
    const r = await validate(guild, f, body[f.k]);
    if (r.err) errors.push(`${f.k} (${r.err})`); else setPath(cur, f.k, r.v);
  }
  if (errors.length) return { errors };
  db.setSettings(guild.id, { [mod]: cur });
  return { ok: true };
}

function values(guildId) {
  const st = db.getSettings(guildId), out = {};
  for (const [mod, fields] of Object.entries(S.fields)) {
    out[mod] = {};
    for (const f of fields) {
      const v = getPath(st[mod] || {}, f.k);
      out[mod][f.k] = f.t === 'welcomeimage' ? S.normalizeImage(v) : (v ?? f.d);
    }
  }
  return out;
}

function start(client) {
  const { CLIENT_ID, CLIENT_SECRET } = process.env;
  const PORT = Number(process.env.PORT || 3000);
  const REDIRECT = process.env.REDIRECT_URI || `http://localhost:${PORT}/callback`;
  if (!CLIENT_SECRET || CLIENT_SECRET.includes('ضع_')) { console.log('[web] CLIENT_SECRET غير موجود في .env — الموقع متوقف (البوت شغال عادي).'); return; }
  const ORIGIN = new URL(REDIRECT).origin, SECURE = ORIGIN.startsWith('https');

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.set({ 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' https://cdn.discordapp.com data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'" });
    next();
  });
  app.use((req, res, next) => (req.method === 'POST' && req.path.endsWith('/welcome/bg') ? next() : express.json({ limit: '100kb' })(req, res, next)));

  const session = (req) => { const s = sessions.get(cookies(req).k7sid); return s && s.exp > Date.now() ? s : null; };
  const setCookie = (res, name, val, maxAge) => res.append('Set-Cookie', `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${SECURE ? '; Secure' : ''}`);

  // ---------- OAuth ----------
  app.get('/login', (req, res) => {
    const state = crypto.randomBytes(16).toString('hex');
    setCookie(res, 'k7state', state, 600);
    res.redirect(`https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: REDIRECT, response_type: 'code', scope: 'identify guilds', state, prompt: 'none' })}`);
  });

  app.get('/callback', async (req, res) => {
    try {
      const { code, state } = req.query;
      if (!code || !state || state !== cookies(req).k7state) return res.status(400).send('Invalid state. <a href="/">Back</a>');
      const tk = await fetch(`${DISCORD}/oauth2/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, grant_type: 'authorization_code', code: String(code), redirect_uri: REDIRECT }) }).then((r) => r.json());
      if (!tk.access_token) return res.status(400).send('Login failed (تأكد من CLIENT_SECRET و Redirect). <a href="/">Back</a>');
      const h = { Authorization: `Bearer ${tk.access_token}` };
      const [user, guilds] = await Promise.all([fetch(`${DISCORD}/users/@me`, { headers: h }).then((r) => r.json()), fetch(`${DISCORD}/users/@me/guilds`, { headers: h }).then((r) => r.json())]);
      if (!user.id || !Array.isArray(guilds)) return res.status(400).send('Login failed. <a href="/">Back</a>');
      const sid = crypto.randomBytes(32).toString('hex');
      sessions.set(sid, { exp: Date.now() + 12 * 3600e3, user: { id: user.id, name: user.global_name || user.username, username: user.username, avatar: user.avatar },
        guilds: guilds.filter((g) => g.owner || (BigInt(g.permissions) & 0x28n)).map((g) => ({ id: g.id, name: g.name, icon: g.icon })) }); // Administrator(0x8) | Manage Server(0x20)
      setCookie(res, 'k7sid', sid, 12 * 3600);
      res.redirect('/');
    } catch (e) { console.error('[web:callback]', e); res.status(500).send('Error'); }
  });

  app.get('/logout', (req, res) => { sessions.delete(cookies(req).k7sid); setCookie(res, 'k7sid', '', 0); res.redirect('/'); });

  // ---------- API ----------
  const api = express.Router();
  api.use((req, res, next) => {
    const s = session(req);
    if (!s) return res.status(401).json({ error: 'unauthorized' });
    if (req.method !== 'GET') {
      if (req.get('x-requested-with') !== 'k7') return res.status(403).json({ error: 'csrf' });
      if (req.get('origin') && req.get('origin') !== ORIGIN) return res.status(403).json({ error: 'origin' });
    }
    const k = cookies(req).k7sid, now = Date.now(), arr = (hits.get(k) || []).filter((t) => now - t < 60000);
    arr.push(now); hits.set(k, arr);
    if (arr.length > 150) return res.status(429).json({ error: 'rate_limited' });
    req.session = s; next();
  });

  api.get('/me', (req, res) => res.json({ user: req.session.user, clientId: CLIENT_ID }));
  api.get('/schema', (req, res) => res.json({ fields: S.fields }));
  api.get('/guilds', (req, res) => res.json(req.session.guilds.map((g) => ({ ...g, botIn: client.guilds.cache.has(g.id) }))));

  const gate = async (req, res, next) => {
    if (!/^\d+$/.test(req.params.gid)) return res.status(400).json({ error: 'bad_id' });
    const guild = client.guilds.cache.get(req.params.gid);
    if (!guild) return res.status(404).json({ error: 'bot_not_in_guild' });
    const m = await guild.members.fetch(req.session.user.id).catch(() => null);
    if (!m || !(guild.ownerId === m.id || m.permissions.has('ManageGuild'))) return res.status(403).json({ error: 'forbidden' });
    req.guild = guild; next();
  };

  api.get('/guilds/:gid', gate, (req, res) => {
    const g = req.guild;
    const texts = {}; for (const c of Object.keys(S.TEXT_DEFAULTS)) texts[c] = db.getText(g.id, c) || '';
    res.json({
      guild: { id: g.id, name: g.name, icon: g.iconURL({ size: 128 }), members: g.memberCount },
      channels: [...g.channels.cache.values()].filter((c) => isText(c) || c.type === 4).sort((a, b) => a.rawPosition - b.rawPosition).map((c) => ({ id: c.id, name: c.name, type: c.type })),
      roles: [...g.roles.cache.values()].filter((r) => r.id !== g.id).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: r.name })),
      values: values(g.id), texts, textDefaults: S.TEXT_DEFAULTS,
    });
  });

  api.post('/guilds/:gid/module/:mod', gate, async (req, res) => {
    if (!S.fields[req.params.mod]) return res.status(404).json({ error: 'unknown_module' });
    const r = await applyModule(req.guild, req.params.mod, req.body || {});
    res.status(r.errors ? 400 : 200).json(r);
  });

  api.post('/guilds/:gid/texts', gate, (req, res) => {
    for (const [cmd, t] of Object.entries(req.body || {})) {
      if (!S.TEXT_DEFAULTS[cmd] || typeof t !== 'string' || t.length > 1000) continue;
      if (t.trim()) db.setText(req.guild.id, cmd, t); else db.resetText(req.guild.id, cmd);
    }
    res.json({ ok: true });
  });

  api.post('/guilds/:gid/panel/:type', gate, async (req, res) => {
    const ch = req.guild.channels.cache.get(String(req.body?.channel));
    if (!isText(ch) || !panels[req.params.type]) return res.status(400).json({ error: 'bad_request' });
    try { await panels[req.params.type](req.guild, ch, { title: String(req.body.title || '').slice(0, 200), description: String(req.body.description || '').slice(0, 1500) }); res.json({ ok: true }); }
    catch (e) { res.status(400).json({ error: 'cannot_send' }); }
  });

  api.post('/guilds/:gid/send', gate, async (req, res) => {
    const { channel, content, embed: asEmbed, title, mention } = req.body || {};
    const ch = req.guild.channels.cache.get(String(channel));
    if (!isText(ch) || typeof content !== 'string' || !content.trim() || content.length > 2000) return res.status(400).json({ error: 'bad_request' });
    const { embed } = require('../util');
    const pre = mention === 'everyone' ? '@everyone' : mention === 'here' ? '@here' : '';
    const text = content.replaceAll('\\n', '\n');
    const payload = asEmbed ? { content: pre || undefined, embeds: [embed(text, typeof title === 'string' ? title.slice(0, 200) : undefined)] } : { content: `${pre}\n${text}`.trim() };
    payload.allowedMentions = { parse: pre ? ['everyone'] : [] };
    try { await ch.send(payload); res.json({ ok: true }); } catch { res.status(400).json({ error: 'cannot_send' }); }
  });

  // ---------- صورة الترحيب ----------
  const bgJson = express.json({ limit: '8mb' });
  api.post('/guilds/:gid/welcome/bg', gate, bgJson, async (req, res) => {
    const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.data || ''));
    if (!m) return res.status(400).json({ error: 'bad_image' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 6 * 1024 * 1024) return res.status(413).json({ error: 'too_large' });
    try { await W.saveBackground(req.guild.id, buf); res.json({ ok: true }); } catch { res.status(400).json({ error: 'bad_image' }); }
  });
  api.delete('/guilds/:gid/welcome/bg', gate, (req, res) => { W.deleteBackground(req.guild.id); res.json({ ok: true }); });
  api.get('/guilds/:gid/welcome/bg', gate, (req, res) => {
    const p = W.bgPath(req.guild.id);
    if (!require('fs').existsSync(p)) return res.status(404).end();
    res.set('Cache-Control', 'no-store'); res.type('image/jpeg').sendFile(p);
  });
  api.post('/guilds/:gid/welcome/preview', gate, async (req, res) => {
    try {
      const m = await req.guild.members.fetch(req.session.user.id);
      const buf = await W.render(req.body?.image, { guildId: req.guild.id, avatarUrl: m.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }),
        displayName: m.displayName, username: m.user.username, server: req.guild.name, count: req.guild.memberCount });
      res.set('Cache-Control', 'no-store').type('image/png').send(buf);
    } catch (e) { console.error('[web:preview]', e.message); res.status(500).json({ error: 'render_failed' }); }
  });
  api.post('/guilds/:gid/welcome/test', gate, async (req, res) => {
    try { const m = await req.guild.members.fetch(req.session.user.id); await require('../events/guildMemberAdd').execute(m); res.json({ ok: true }); }
    catch { res.status(400).json({ error: 'cannot_send' }); }
  });

  app.use('/api', api);
  app.use(express.static(path.join(__dirname, 'public')));

  setInterval(() => { const n = Date.now(); for (const [k, v] of sessions) if (v.exp < n) sessions.delete(k); }, 600000).unref();
  app.listen(PORT, process.env.HOST || '0.0.0.0', () => console.log(`[web] Dashboard: ${ORIGIN.replace(/:\d+$/, '')}:${PORT}  (Redirect: ${REDIRECT})`));
}

module.exports = { start, applyModule, validate };
