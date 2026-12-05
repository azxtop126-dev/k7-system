// تعريف كل الاعدادات اللي يتحكم فيها الموقع (الخادم والواجهة يستخدمونه)
const F = (k, t, x = {}) => ({ k, t, ...x });

// ---------- صورة الترحيب ----------
const FONTS = ['cairo', 'tajawal', 'poppins'];
const DEFAULT_IMAGE = {
  w: 1000, h: 400, bgColor: '#0b0b0b', overlay: 35,
  avatar: { show: true, x: 500, y: 140, size: 180, shape: 'circle', borderWidth: 6, borderColor: '#ffffff' },
  name: { show: true, x: 500, y: 290, size: 48, color: '#ffffff', font: 'cairo', align: 'center', shadow: true, text: '{displayname}' },
  user: { show: true, x: 500, y: 340, size: 28, color: '#b5b5b5', font: 'poppins', align: 'center', shadow: true, text: '@{username}' },
  extra: { show: false, x: 500, y: 380, size: 22, color: '#8a8a8a', font: 'cairo', align: 'center', shadow: false, text: 'Member #{count}' },
};
const clamp = (v, min, max, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : d; };
const hex = (v, d) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
const pick = (v, opts, d) => (opts.includes(v) ? v : d);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);

function normalizeImage(raw) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const D = DEFAULT_IMAGE;
  const w = clamp(raw.w, 400, 1600, D.w), h = clamp(raw.h, 150, 800, D.h);
  const a = raw.avatar || {};
  const text = (r = {}, d) => ({
    show: bool(r.show, d.show), x: clamp(r.x, -200, w + 200, d.x), y: clamp(r.y, -200, h + 200, d.y), size: clamp(r.size, 8, 300, d.size),
    color: hex(r.color, d.color), font: pick(r.font, FONTS, d.font), align: pick(r.align, ['left', 'center', 'right'], d.align),
    shadow: bool(r.shadow, d.shadow), text: typeof r.text === 'string' ? r.text.slice(0, 120) : d.text,
  });
  return {
    w, h, bgColor: hex(raw.bgColor, D.bgColor), overlay: clamp(raw.overlay, 0, 90, D.overlay),
    avatar: { show: bool(a.show, D.avatar.show), x: clamp(a.x, -200, w + 200, D.avatar.x), y: clamp(a.y, -200, h + 200, D.avatar.y), size: clamp(a.size, 20, 500, D.avatar.size),
      shape: pick(a.shape, ['circle', 'rounded', 'square'], D.avatar.shape), borderWidth: clamp(a.borderWidth, 0, 30, D.avatar.borderWidth), borderColor: hex(a.borderColor, D.avatar.borderColor) },
    name: text(raw.name, D.name), user: text(raw.user, D.user), extra: text(raw.extra, D.extra),
  };
}

// ---------- الردود التلقائية المتعددة ----------
const TRIGGERS = ['any', 'contains', 'exact', 'startswith'];
function normalizeRules(raw, ids) {
  if (!Array.isArray(raw)) return null;
  if (raw.length > 25) return null;
  const list = (v, max) => (Array.isArray(v) ? [...new Set(v.map(String))].slice(0, max) : []);
  return raw.map((r, i) => ({
    id: typeof r.id === 'string' && /^[a-z0-9]{3,20}$/.test(r.id) ? r.id : `r${Date.now().toString(36)}${i}`,
    name: typeof r.name === 'string' ? r.name.slice(0, 60) : `Rule ${i + 1}`,
    enabled: bool(r.enabled, true), trigger: pick(r.trigger, TRIGGERS, 'contains'),
    keywords: Array.isArray(r.keywords) ? r.keywords.map((k) => String(k).trim().slice(0, 100)).filter(Boolean).slice(0, 50) : [],
    message: typeof r.message === 'string' ? r.message.slice(0, 1500) : '',
    embed: bool(r.embed, false), reply: bool(r.reply, true),
    cooldown: clamp(r.cooldown, 0, 3600, 10), deleteAfter: clamp(r.deleteAfter, 0, 3600, 0),
    channels: list(r.channels, 100), ignoreChannels: list(r.ignoreChannels, 100), ignoreRoles: list(r.ignoreRoles, 100),
  }));
}

const fields = {
  autoreply: [
    F('enabled', 'bool', { d: false }), F('message', 'text', { d: '', max: 1500 }), F('embed', 'bool', { d: false }), F('reply', 'bool', { d: true }),
    F('cooldown', 'int', { d: 10, min: 0, max: 3600 }), F('deleteAfter', 'int', { d: 0, min: 0, max: 3600 }),
    F('whitelist', 'channels', { d: [], kind: 'text' }), F('roleWhitelist', 'roles', { d: [] }),
    F('rules', 'rules', { d: [] }),
  ],
  welcome: [F('enabled', 'bool', { d: false }), F('channel', 'channel', { d: null, kind: 'text' }), F('message', 'text', { d: '', max: 1500 }), F('mention', 'bool', { d: true }), F('useImage', 'bool', { d: false }), F('image', 'welcomeimage', { d: DEFAULT_IMAGE })],
  protection: [
    F('antinuke.enabled', 'bool', { d: false }), F('antinuke.limit', 'int', { d: 3, min: 1, max: 20 }), F('antinuke.windowSec', 'int', { d: 30, min: 5, max: 300 }),
    F('antinuke.punishment', 'select', { d: 'ban', options: ['ban', 'kick', 'strip'] }), F('antinuke.revert', 'bool', { d: true }),
    F('antiraid.enabled', 'bool', { d: false }), F('antiraid.joins', 'int', { d: 6, min: 2, max: 50 }), F('antiraid.seconds', 'int', { d: 10, min: 3, max: 120 }),
    F('antiraid.action', 'select', { d: 'kick', options: ['kick', 'ban'] }), F('antiraid.minAccountDays', 'int', { d: 0, min: 0, max: 365 }),
    F('antispam.enabled', 'bool', { d: false }), F('antispam.messages', 'int', { d: 6, min: 3, max: 30 }), F('antispam.seconds', 'int', { d: 5, min: 2, max: 30 }), F('antispam.timeoutMin', 'int', { d: 10, min: 1, max: 1440 }),
    F('antilink.enabled', 'bool', { d: false }), F('antilink.timeoutMin', 'int', { d: 0, min: 0, max: 1440 }), F('antilink.channels', 'channels', { d: [], kind: 'text' }),
    F('antibot.enabled', 'bool', { d: false }),
    F('logChannel', 'channel', { d: null, kind: 'text' }), F('whitelist', 'userids', { d: [] }),
  ],
  ticket: [
    F('category', 'channel', { d: null, kind: 'category' }), F('logChannel', 'channel', { d: null, kind: 'text' }), F('supportRole', 'role', { d: null }),
    F('max', 'int', { d: 1, min: 1, max: 10 }), F('categories', 'categories', { d: [] }),
  ],
  rating: [F('channel', 'channel', { d: null, kind: 'text' }), F('emoji', 'emoji', { d: '❤️' }), F('extraEmoji', 'emoji', { d: '' })],
  suggest: [F('channel', 'channel', { d: null, kind: 'text' })],
  logs: [F('channel', 'channel', { d: null, kind: 'text' })],
  autorole: [F('role', 'role', { d: null })],
};

const TEXT_DEFAULTS = {
  ban: '🔨 تم حظر {user}\n**السبب:** {reason}',
  kick: '👢 تم طرد {user}\n**السبب:** {reason}',
  timeout: '🔇 تم ميوت {user} لمدة {count} دقيقة\n**السبب:** {reason}',
  clear: '🧹 تم مسح {count} رسالة',
  warn: '⚠️ تم تحذير {user}\n**السبب:** {reason}\n**التحذيرات:** {count}',
  lock: '🔒 تم قفل {user}',
  unlock: '🔓 تم فتح {user}',
  slowmode: '🐢 السلو مود: {count} ثانية',
};

module.exports = { fields, TEXT_DEFAULTS, DEFAULT_IMAGE, FONTS, normalizeImage, normalizeRules };
