const db = require('../db');
const { embed } = require('../util');

const DEFAULTS = {
  antinuke: { enabled: false, limit: 3, windowSec: 30, punishment: 'ban', revert: true },
  antiraid: { enabled: false, joins: 6, seconds: 10, action: 'kick', minAccountDays: 0 },
  antispam: { enabled: false, messages: 6, seconds: 5, timeoutMin: 10 },
  antilink: { enabled: false, timeoutMin: 0, channels: [] },
  antibot: { enabled: false },
  whitelist: [],
  logChannel: null,
};

function get(gid) {
  const p = db.getSettings(gid).protection || {};
  const out = {};
  for (const k of Object.keys(DEFAULTS)) {
    const d = DEFAULTS[k];
    if (Array.isArray(d)) out[k] = p[k] || [];
    else if (d && typeof d === 'object') out[k] = { ...d, ...(p[k] || {}) };
    else out[k] = p[k] ?? d;
  }
  return out;
}
const save = (gid, prot) => db.setSettings(gid, { protection: prot });

const isTrusted = (guild, userId, prot) =>
  userId === guild.ownerId || userId === guild.client.user.id || prot.whitelist.includes(userId);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function whoDid(guild, type, targetId) {
  await sleep(700);
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 6 });
    const e = logs.entries.find((x) => Date.now() - x.createdTimestamp < 15000 && (!targetId || x.targetId === targetId));
    return e?.executor || null;
  } catch { return null; }
}

async function log(guild, prot, description, title = '🛡️ K7 Protection') {
  const ch = prot.logChannel && guild.channels.cache.get(prot.logChannel);
  if (ch) await ch.send({ embeds: [embed(description, title)], allowedMentions: { parse: [] } }).catch(() => {});
}

async function punish(guild, userId, how, reason) {
  const m = await guild.members.fetch(userId).catch(() => null);
  try {
    if (how === 'ban') await guild.members.ban(userId, { reason });
    else if (how === 'kick' && m) await m.kick(reason);
    else if (how === 'strip' && m) await m.roles.set([], reason);
    else return false;
    return true;
  } catch { return false; }
}

const hits = new Map();
function track(gid, uid, action, windowSec) {
  const key = `${gid}:${uid}:${action}`;
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowSec * 1000);
  arr.push(now);
  hits.set(key, arr);
  return arr.length;
}

module.exports = { DEFAULTS, get, save, isTrusted, whoDid, log, punish, track, sleep };
