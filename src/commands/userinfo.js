const { SlashCommandBuilder } = require('discord.js');
const { embed } = require('../util');
module.exports = {
  data: new SlashCommandBuilder().setName('userinfo').setDescription('معلومات عضو / User info')
    .addUserOption((o) => o.setName('user').setDescription('العضو (افتراضي انت)')),
  async execute(i) {
    const u = i.options.getUser('user') || i.user, m = await i.guild.members.fetch(u.id).catch(() => null);
    const e = embed(
      `**الاسم:** ${u.tag}\n**الايدي:** ${u.id}\n**انشاء الحساب:** <t:${Math.floor(u.createdTimestamp / 1000)}:R>` +
      (m ? `\n**دخل السيرفر:** <t:${Math.floor(m.joinedTimestamp / 1000)}:R>\n**أعلى رتبة:** ${m.roles.highest}\n**عدد الرتب:** ${m.roles.cache.size - 1}` : ''), 'معلومات العضو')
      .setThumbnail(u.displayAvatarURL({ size: 256 }));
    return i.reply({ embeds: [e] });
  },
};
