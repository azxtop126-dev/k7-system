const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');
const { ok } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('autorole').setDescription('رتبة تنعطى تلقائياً للداخلين الجدد')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addRoleOption((o) => o.setName('role').setDescription('الرتبة (اتركها فاضية للإيقاف)')),
  async execute(i) {
    const r = i.options.getRole('role');
    db.setSettings(i.guildId, { autorole: { role: r ? r.id : null } });
    return ok(i, r ? `✅ الداخلين الجدد ياخذون ${r}` : 'تم إيقاف الرتبة التلقائية.', true);
  },
};
