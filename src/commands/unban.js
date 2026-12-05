const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ok } = require('../util');
module.exports = {
  data: new SlashCommandBuilder().setName('unban').setDescription('فك حظر / Unban')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption((o) => o.setName('user_id').setDescription('ايدي الشخص').setRequired(true)),
  async execute(i) {
    const id = i.options.getString('user_id').trim();
    const done = await i.guild.members.unban(id).then(() => true).catch(() => false);
    return ok(i, done ? `✅ تم فك الحظر عن \`${id}\`` : 'ما لقيت حظر بهذا الايدي.', true);
  },
};
