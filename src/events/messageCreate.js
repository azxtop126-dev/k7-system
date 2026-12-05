const db = require('../db');
const { embed } = require('../util');

const lastReply = new Map(); // key -> timestamp

const fill = (s, msg) => s.replaceAll('{user}', `<@${msg.author.id}>`).replaceAll('{username}', msg.author.username)
  .replaceAll('{server}', msg.guild.name).replaceAll('{channel}', `<#${msg.channel.id}>`);

function matches(rule, content) {
  if (rule.trigger === 'any') return true;
  const c = content.toLowerCase();
  return rule.keywords.some((k) => {
    k = k.toLowerCase();
    return rule.trigger === 'contains' ? c.includes(k) : rule.trigger === 'exact' ? c.trim() === k : c.startsWith(k);
  });
}

async function send(msg, { message, embed: asEmbed, reply, deleteAfter }, pingUser) {
  const text = fill(message, msg);
  const allowedMentions = pingUser ? { users: [msg.author.id] } : { parse: [] };
  const payload = asEmbed ? { embeds: [embed(text)], allowedMentions } : { content: text, allowedMentions };
  try {
    const sent = reply ? await msg.reply(payload) : await msg.channel.send(payload);
    if (deleteAfter > 0) setTimeout(() => sent.delete().catch(() => {}), deleteAfter * 1000);
  } catch { /* no perms */ }
}

module.exports = {
  name: 'messageCreate',
  async execute(msg) {
    if (!msg.guild || msg.author.bot || msg.webhookId) return;
    const s = db.getSettings(msg.guild.id).autoreply;
    if (!s) return;
    const now = Date.now();
    const hasRole = (ids) => msg.member && (ids || []).some((r) => msg.member.roles.cache.has(r));

    // ---- القواعد المتعددة (اول قاعدة تطابق ترد) ----
    for (const rule of Array.isArray(s.rules) ? s.rules : []) {
      if (!rule.enabled || !rule.message) continue;
      if (rule.channels?.length && !rule.channels.includes(msg.channel.id)) continue;
      if (rule.ignoreChannels?.includes(msg.channel.id) || hasRole(rule.ignoreRoles)) continue;
      if (!matches(rule, msg.content)) continue;
      const key = `${rule.id}:${msg.channel.id}`;
      if (now - (lastReply.get(key) || 0) < (rule.cooldown ?? 10) * 1000) return;
      lastReply.set(key, now);
      return send(msg, rule, true);
    }

    // ---- الرد العام القديم (على كل رسالة) ----
    if (!s.enabled || !s.message) return;
    if ((s.whitelist || []).includes(msg.channel.id) || hasRole(s.roleWhitelist)) return;
    const key = `g:${msg.channel.id}`;
    if (now - (lastReply.get(key) || 0) < (s.cooldown ?? 10) * 1000) return;
    lastReply.set(key, now);
    return send(msg, { message: s.message, embed: s.embed, reply: s.reply !== false, deleteAfter: s.deleteAfter || 0 }, false);
  },
};
