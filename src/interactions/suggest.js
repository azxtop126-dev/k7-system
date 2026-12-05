const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const db = require('../db');
const S = require('../lib/suggest');

module.exports = {
  prefix: 'sugg',
  async execute(i) {
    const [, action, id] = i.customId.split(':');

    if (i.isButton() && action === 'open') {
      return i.showModal(new ModalBuilder().setCustomId('sugg:submit').setTitle('اقتراح جديد').addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('text').setLabel('اكتب اقتراحك').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1500))));
    }
    if (i.isModalSubmit() && action === 'submit') {
      const sid = await S.post(i.guild, i.user, i.fields.getTextInputValue('text'));
      return i.reply({ content: sid ? `تم إرسال اقتراحك (#${sid}) ✅` : 'قناة الاقتراحات مو محددة.', ephemeral: true });
    }
    if (i.isButton() && (action === 'up' || action === 'down')) {
      const row = db.suggGet(Number(id));
      if (!row || row.status !== 'pending') return i.reply({ content: 'التصويت مقفل.', ephemeral: true });
      db.suggVote(Number(id), i.user.id, action === 'up' ? 1 : -1);
      const { up, down } = db.suggCounts(Number(id));
      return i.update(S.render(row, up, down));
    }
  },
};
