const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ok, text } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('clear').setDescription('مسح رسائل / Bulk delete')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((o) => o.setName('amount').setDescription('العدد (1-100)').setMinValue(1).setMaxValue(100).setRequired(true))
    .addUserOption((o) => o.setName('user').setDescription('مسح رسائل شخص فقط')),
  async execute(i) {
    await i.deferReply({ ephemeral: true });
    const amount = i.options.getInteger('amount'), user = i.options.getUser('user');
    let msgs = await i.channel.messages.fetch({ limit: 100 });
    if (user) msgs = msgs.filter((m) => m.author.id === user.id);
    const del = await i.channel.bulkDelete([...msgs.values()].slice(0, amount), true);
    return i.editReply({ embeds: [require('../util').embed(text(i.guildId, 'clear', '🧹 تم مسح {count} رسالة', { count: del.size }))] });
  },
};
