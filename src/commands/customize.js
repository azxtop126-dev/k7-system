const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');
const { ok } = require('../util');

const CMDS = ['ban', 'kick', 'timeout', 'clear', 'warn', 'lock', 'unlock', 'slowmode'];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('customize').setDescription('تعديل رد أي أمر / Customize a command response')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((c) => c.setName('set').setDescription('تغيير رد أمر')
      .addStringOption((o) => o.setName('command').setDescription('الأمر').setRequired(true).addChoices(...CMDS.map((x) => ({ name: x, value: x }))))
      .addStringOption((o) => o.setName('text').setDescription('الرد الجديد. المتغيرات: {user} {reason} {mod} {count}').setRequired(true)))
    .addSubcommand((c) => c.setName('reset').setDescription('رجوع الرد الافتراضي')
      .addStringOption((o) => o.setName('command').setDescription('الأمر').setRequired(true).addChoices(...CMDS.map((x) => ({ name: x, value: x }))))),

  async execute(i) {
    const cmd = i.options.getString('command');
    if (i.options.getSubcommand() === 'set') {
      db.setText(i.guildId, cmd, i.options.getString('text'));
      return ok(i, `تم تعديل رد **/${cmd}** ✅`, true);
    }
    db.resetText(i.guildId, cmd);
    return ok(i, `رجع رد **/${cmd}** للافتراضي`, true);
  },
};
