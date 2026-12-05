// لوحات (ازرار / سلكت منيو) تنرسل من الموقع
const { ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../db');
const T = require('./ticket');
const { embed, toComponentEmoji } = require('../util');

async function ticketPanel(guild, channel, o = {}) {
  const c = T.cfg(guild.id);
  const cats = c.categories.length ? c.categories : [{ id: 'support', label: 'الدعم الفني', description: 'فتح تذكرة دعم', emoji: '🎫' }];
  const menu = new StringSelectMenuBuilder().setCustomId('ticket:open').setPlaceholder('اختر نوع التذكرة').addOptions(cats.map((x) => {
    const opt = { label: x.label, value: x.id }; if (x.description) opt.description = x.description; if (x.emoji) opt.emoji = toComponentEmoji(x.emoji); return opt;
  }));
  return channel.send({ embeds: [embed((o.description || 'اختر القسم المناسب من القائمة تحت لفتح تذكرة، وانتظر الفريق.').replaceAll('\\n', '\n'), o.title || '🎫 الدعم الفني')], components: [new ActionRowBuilder().addComponents(menu)] });
}

async function ratingPanel(guild, channel, o = {}) {
  const btn = new ButtonBuilder().setCustomId(`rate:open:${guild.id}`).setLabel('تقييم').setEmoji('⭐').setStyle(ButtonStyle.Secondary);
  return channel.send({ embeds: [embed((o.description || 'اضغط الزر وشاركنا تقييمك لخدماتنا.').replaceAll('\\n', '\n'), o.title || '⭐ قيّمنا')], components: [new ActionRowBuilder().addComponents(btn)] });
}

async function suggestPanel(guild, channel, o = {}) {
  const btn = new ButtonBuilder().setCustomId('sugg:open').setLabel('إرسال اقتراح').setEmoji('💡').setStyle(ButtonStyle.Secondary);
  return channel.send({ embeds: [embed(o.description || 'عندك فكرة؟ اضغط الزر واكتب اقتراحك.', o.title || '💡 صندوق الاقتراحات')], components: [new ActionRowBuilder().addComponents(btn)] });
}

module.exports = { ticket: ticketPanel, rating: ratingPanel, suggest: suggestPanel };
