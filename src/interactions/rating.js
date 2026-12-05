const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const db = require('../db');
const { embed, resolveEmoji } = require('../util');

module.exports = {
  prefix: 'rate',
  async execute(i, client) {
    const [, action, guildId] = i.customId.split(':');

    if (i.isButton() && action === 'open') {
      const modal = new ModalBuilder().setCustomId(`rate:submit:${guildId}`).setTitle('تقييمك').addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('stars').setLabel('عدد النجوم من 1 إلى 5').setStyle(TextInputStyle.Short).setRequired(true).setMinLength(1).setMaxLength(1).setPlaceholder('5')),
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('comment').setLabel('اكتب تقييمك').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1000)));
      return i.showModal(modal);
    }

    if (i.isModalSubmit() && action === 'submit') {
      const stars = parseInt(i.fields.getTextInputValue('stars'), 10);
      if (!(stars >= 1 && stars <= 5)) return i.reply({ content: 'اكتب رقم من 1 إلى 5 في خانة النجوم.', ephemeral: true });
      const comment = i.fields.getTextInputValue('comment');

      const guild = client.guilds.cache.get(guildId);
      const s = db.getSettings(guildId).rating || {};
      const ch = guild && s.channel && guild.channels.cache.get(s.channel);
      if (!ch) return i.reply({ content: 'نظام التقييم مو مفعل في هذا السيرفر.', ephemeral: true });

      const emoji = (await resolveEmoji(guild, s.emoji)) || '❤️';
      const extra = s.extraEmoji ? ` ${await resolveEmoji(guild, s.extraEmoji) || ''}` : '';
      const e = embed(`${comment}`, `${emoji} تقييم جديد`)
        .addFields({ name: 'التقييم', value: '⭐'.repeat(stars) + '▫️'.repeat(5 - stars) + `  (${stars}/5)`, inline: true },
                   { name: 'العضو', value: `<@${i.user.id}>`, inline: true })
        .setThumbnail(i.user.displayAvatarURL());
      const sent = await ch.send({ content: `<@${i.user.id}> ${emoji}${extra}`, embeds: [e], allowedMentions: { users: [i.user.id] } });
      await sent.react(emoji).catch(() => {});
      if (extra.trim()) await sent.react(extra.trim()).catch(() => {});
      return i.reply({ content: `شكراً لتقييمك ${emoji}`, ephemeral: true });
    }
  },
};
