const db = require('../db');
const { embed } = require('../util');

const send = (guild, desc, title) => {
  const id = db.getSettings(guild.id).logs?.channel;
  const ch = id && guild.channels.cache.get(id);
  if (ch) ch.send({ embeds: [embed(desc, title)], allowedMentions: { parse: [] } }).catch(() => {});
};
const cut = (s) => (s && s.length > 900 ? s.slice(0, 900) + '…' : s || '—');

module.exports = [
  { name: 'messageDelete', execute(m) {
      if (!m.guild || m.partial || m.author?.bot) return;
      send(m.guild, `**الكاتب:** <@${m.author.id}>\n**الروم:** ${m.channel}\n**المحتوى:** ${cut(m.content)}`, '🗑️ رسالة محذوفة');
  } },
  { name: 'messageUpdate', execute(o, n) {
      if (!n.guild || o.partial || o.author?.bot || o.content === n.content) return;
      send(n.guild, `**الكاتب:** <@${o.author.id}>\n**الروم:** ${n.channel}\n**قبل:** ${cut(o.content)}\n**بعد:** ${cut(n.content)}\n[الذهاب للرسالة](${n.url})`, '✏️ رسالة معدلة');
  } },
  { name: 'guildMemberAdd', execute(m) { send(m.guild, `<@${m.id}> (${m.user.tag})\nعمر الحساب: <t:${Math.floor(m.user.createdTimestamp / 1000)}:R>`, '📥 عضو دخل'); } },
  { name: 'guildMemberRemove', execute(m) { send(m.guild, `<@${m.id}> (${m.user?.tag || '?'})`, '📤 عضو طلع'); } },
];
