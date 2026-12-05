const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../db');
const { embed } = require('../util');

const STATUS = { pending: '⏳ قيد المراجعة', accepted: '✅ مقبول', denied: '❌ مرفوض' };

function render(row, u, c) {
  const e = embed(row.text, `💡 اقتراح #${row.id}`)
    .addFields({ name: 'المقترح', value: `<@${row.user_id}>`, inline: true }, { name: 'الحالة', value: STATUS[row.status], inline: true });
  if (row.note) e.addFields({ name: 'ملاحظة الإدارة', value: row.note });
  const done = row.status !== 'pending';
  const comps = [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`sugg:up:${row.id}`).setLabel(`${u}`).setEmoji('👍').setStyle(ButtonStyle.Secondary).setDisabled(done),
    new ButtonBuilder().setCustomId(`sugg:down:${row.id}`).setLabel(`${c}`).setEmoji('👎').setStyle(ButtonStyle.Secondary).setDisabled(done))];
  return { embeds: [e], components: comps, allowedMentions: { parse: [] } };
}

async function post(guild, user, text) {
  const s = db.getSettings(guild.id).suggest;
  const ch = s?.channel && guild.channels.cache.get(s.channel);
  if (!ch) return null;
  const id = db.suggAdd(guild.id, ch.id, user.id, text);
  const msg = await ch.send(render(db.suggGet(id), 0, 0));
  db.suggSetMsg(id, msg.id);
  return id;
}

async function refresh(guild, id) {
  const row = db.suggGet(id);
  if (!row) return false;
  const ch = guild.channels.cache.get(row.channel_id);
  const msg = ch && await ch.messages.fetch(row.message_id).catch(() => null);
  if (!msg) return false;
  const { up, down } = db.suggCounts(id);
  await msg.edit(render(row, up, down));
  return true;
}

module.exports = { render, post, refresh };
