const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');
const { ok } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('clearwarns').setDescription('مسح تحذيرات عضو / Clear warnings')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('العضو').setRequired(true)),
  async execute(i) {
    const u = i.options.getUser('user');
    return ok(i, `تم مسح **${db.clearWarns(i.guildId, u.id)}** تحذير من <@${u.id}>`, true);
  },
};
