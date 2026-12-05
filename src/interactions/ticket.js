const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const db = require('../db');
const T = require('../lib/ticket');

module.exports = {
  prefix: 'ticket',
  async execute(i) {
    const action = i.customId.split(':')[1];

    if (i.isStringSelectMenu() && action === 'open') return T.createTicket(i, i.values[0]);
    if (i.isButton() && action === 'openbtn') return T.createTicket(i, 'support');

    const t = db.ticketGet(i.channelId);
    const c = T.cfg(i.guildId);

    if (i.isButton() && action === 'claim') {
      if (!t) return;
      if (!T.isStaff(i.member, c)) return i.reply({ content: 'هذا الزر للإدارة فقط.', ephemeral: true });
      if (t.claimed_by) return i.reply({ content: `التذكرة مستلمة من <@${t.claimed_by}>`, ephemeral: true });
      db.ticketClaim(i.channelId, i.user.id);
      await i.update({ components: [T.controlRow(true)] });
      return i.channel.send({ content: `🙋 <@${i.user.id}> استلم التذكرة.`, allowedMentions: { parse: [] } });
    }

    if (i.isButton() && action === 'close') {
      if (!t) return;
      if (!T.isStaff(i.member, c) && i.user.id !== t.user_id) return i.reply({ content: 'ما تقدر تسكر هذي التذكرة.', ephemeral: true });
      const modal = new ModalBuilder().setCustomId('ticket:closemodal').setTitle('إغلاق التذكرة').addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('reason').setLabel('سبب الإغلاق (اختياري)').setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(500)));
      return i.showModal(modal);
    }

    if (i.isModalSubmit() && action === 'closemodal') {
      if (!t) return i.reply({ content: 'هذي مو تذكرة.', ephemeral: true });
      await i.reply({ content: '🔒 جاري الإغلاق وحفظ النسخة...' });
      return T.closeTicket(i.channel, i.user, i.fields.getTextInputValue('reason'));
    }
  },
};
