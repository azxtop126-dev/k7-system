const { ChannelType, PermissionFlagsBits: PF, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require('discord.js');
const db = require('../db');
const { embed } = require('../util');

const cfg = (gid) => ({ category: null, logChannel: null, supportRole: null, max: 1, categories: [], counter: 0, ...(db.getSettings(gid).ticket || {}) });
const saveCfg = (gid, c) => db.setSettings(gid, { ticket: c });
const isStaff = (member, c) => member.permissions.has(PF.ManageChannels) || (c.supportRole && member.roles.cache.has(c.supportRole));

const controlRow = (claimed) => new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('ticket:claim').setLabel(claimed ? 'تم الاستلام' : 'استلام').setEmoji('🙋').setStyle(ButtonStyle.Secondary).setDisabled(!!claimed),
  new ButtonBuilder().setCustomId('ticket:close').setLabel('إغلاق').setEmoji('🔒').setStyle(ButtonStyle.Secondary),
);

async function createTicket(i, catId) {
  const c = cfg(i.guildId);
  if (db.ticketCountOpen(i.guildId, i.user.id) >= c.max)
    return i.reply({ content: `عندك ${c.max} تذكرة مفتوحة بالفعل، سكّرها أول.`, ephemeral: true });
  await i.deferReply({ ephemeral: true });

  const cat = c.categories.find((x) => x.id === catId) || { id: 'support', label: 'الدعم الفني' };
  c.counter += 1; saveCfg(i.guildId, c);

  const base = [PF.ViewChannel, PF.SendMessages, PF.ReadMessageHistory, PF.AttachFiles, PF.EmbedLinks];
  const overwrites = [
    { id: i.guild.roles.everyone.id, deny: [PF.ViewChannel] },
    { id: i.user.id, allow: base },
    { id: i.client.user.id, allow: [...base, PF.ManageChannels] },
  ];
  if (c.supportRole && i.guild.roles.cache.has(c.supportRole)) overwrites.push({ id: c.supportRole, allow: base });

  const ch = await i.guild.channels.create({
    name: `ticket-${String(c.counter).padStart(4, '0')}`,
    type: ChannelType.GuildText,
    parent: c.category && i.guild.channels.cache.has(c.category) ? c.category : null,
    topic: `ticket:${i.user.id}`,
    permissionOverwrites: overwrites,
  });
  db.ticketAdd(ch.id, i.guildId, i.user.id, cat.id);

  const ping = c.supportRole ? ` <@&${c.supportRole}>` : '';
  await ch.send({
    content: `<@${i.user.id}>${ping}`,
    embeds: [embed(`أهلاً <@${i.user.id}> 👋\n**القسم:** ${cat.label}\n\nاكتب مشكلتك بالتفصيل وانتظر أحد من الفريق.`, `تذكرة #${String(c.counter).padStart(4, '0')}`)],
    components: [controlRow(false)],
    allowedMentions: { users: [i.user.id], roles: c.supportRole ? [c.supportRole] : [] },
  });
  return i.editReply({ content: `تم فتح تذكرتك: ${ch}` });
}

async function buildTranscript(channel) {
  let all = [], before;
  for (let n = 0; n < 5; n++) {
    const batch = await channel.messages.fetch({ limit: 100, before }).catch(() => null);
    if (!batch || !batch.size) break;
    all.push(...batch.values()); before = batch.last().id;
  }
  all.reverse();
  const lines = all.map((m) => `[${new Date(m.createdTimestamp).toISOString()}] ${m.author.tag}: ${m.content}${m.attachments.size ? ' ' + [...m.attachments.values()].map((a) => a.url).join(' ') : ''}${!m.content && m.embeds.length ? ' [embed]' : ''}`);
  return Buffer.from(lines.join('\n') || '(empty)', 'utf8');
}

async function closeTicket(channel, closer, reason) {
  const t = db.ticketGet(channel.id);
  if (!t || t.closed) return false;
  db.ticketClose(channel.id);
  const c = cfg(channel.guild.id);
  const buf = await buildTranscript(channel);
  const file = () => new AttachmentBuilder(buf, { name: `transcript-${channel.name}.txt` });

  const info = embed(`**التذكرة:** ${channel.name}\n**صاحبها:** <@${t.user_id}>\n**أغلقها:** <@${closer.id}>\n**المستلم:** ${t.claimed_by ? `<@${t.claimed_by}>` : '—'}\n**السبب:** ${reason || '—'}`, '🔒 تم إغلاق تذكرة');
  const log = c.logChannel && channel.guild.channels.cache.get(c.logChannel);
  if (log) await log.send({ embeds: [info], files: [file()], allowedMentions: { parse: [] } }).catch(() => {});

  const user = await channel.client.users.fetch(t.user_id).catch(() => null);
  if (user) {
    const rating = db.getSettings(channel.guild.id).rating;
    const rows = rating?.channel ? [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`rate:open:${channel.guild.id}`).setLabel('قيّم الخدمة').setEmoji('⭐').setStyle(ButtonStyle.Secondary))] : [];
    await user.send({ embeds: [embed(`تم إغلاق تذكرتك في **${channel.guild.name}**\n**السبب:** ${reason || '—'}\n\nنسخة المحادثة مرفقة.`)], files: [file()], components: rows }).catch(() => {});
  }
  setTimeout(() => channel.delete('Ticket closed').catch(() => {}), 5000);
  return true;
}

module.exports = { cfg, saveCfg, isStaff, controlRow, createTicket, closeTicket };
