const { SlashCommandBuilder } = require('discord.js');
const { embed } = require('../util');
module.exports = {
  data: new SlashCommandBuilder().setName('serverinfo').setDescription('معلومات السيرفر / Server info'),
  async execute(i) {
    const g = i.guild;
    const e = embed(
      `**الاسم:** ${g.name}\n**المالك:** <@${g.ownerId}>\n**الأعضاء:** ${g.memberCount}\n**الرومات:** ${g.channels.cache.size}\n**الرتب:** ${g.roles.cache.size}\n**البوستات:** ${g.premiumSubscriptionCount || 0}\n**انشاء السيرفر:** <t:${Math.floor(g.createdTimestamp / 1000)}:R>`, 'معلومات السيرفر');
    if (g.iconURL()) e.setThumbnail(g.iconURL({ size: 256 }));
    return i.reply({ embeds: [e] });
  },
};
