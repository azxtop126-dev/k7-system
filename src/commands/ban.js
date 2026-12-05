const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ok, text } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('ban').setDescription('حظر عضو / Ban a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((o) => o.setName('user').setDescription('العضو').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('السبب')),
  async execute(i) {
    const user = i.options.getUser('user'), reason = i.options.getString('reason') || 'بدون سبب';
    const member = await i.guild.members.fetch(user.id).catch(() => null);
    if (member && !member.bannable) return ok(i, 'ما أقدر أبنده (رتبته أعلى مني أو مثل رتبتي).', true);
    if (member && member.roles.highest.position >= i.member.roles.highest.position && i.user.id !== i.guild.ownerId)
      return ok(i, 'رتبته أعلى منك أو تساويك.', true);
    await i.guild.members.ban(user.id, { reason: `${i.user.tag}: ${reason}` });
    return ok(i, text(i.guildId, 'ban', '🔨 تم حظر {user}\n**السبب:** {reason}', { user: `<@${user.id}>`, reason, mod: `<@${i.user.id}>` }));
  },
};
