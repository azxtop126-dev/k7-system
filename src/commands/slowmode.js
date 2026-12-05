const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ok, text } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('slowmode').setDescription('سلو مود / Slowmode')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption((o) => o.setName('seconds').setDescription('ثواني (0 = ايقاف)').setMinValue(0).setMaxValue(21600).setRequired(true)),
  async execute(i) {
    const s = i.options.getInteger('seconds');
    await i.channel.setRateLimitPerUser(s);
    return ok(i, text(i.guildId, 'slowmode', '🐢 السلو مود: {count} ثانية', { count: s }));
  },
};
