const { SlashCommandBuilder } = require('discord.js');
const { embed } = require('../util');
module.exports = {
  data: new SlashCommandBuilder().setName('avatar').setDescription('صورة عضو / Avatar')
    .addUserOption((o) => o.setName('user').setDescription('العضو (افتراضي انت)')),
  async execute(i) {
    const u = i.options.getUser('user') || i.user;
    return i.reply({ embeds: [embed(`[تحميل الصورة](${u.displayAvatarURL({ size: 1024 })})`, u.tag).setImage(u.displayAvatarURL({ size: 1024 }))] });
  },
};
