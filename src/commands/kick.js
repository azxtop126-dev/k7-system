const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ok, text } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('kick').setDescription('طرد عضو / Kick a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((o) => o.setName('user').setDescription('العضو').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('السبب')),
  async execute(i) {
    const m = i.options.getMember('user'), reason = i.options.getString('reason') || 'بدون سبب';
    if (!m) return ok(i, 'العضو مو موجود في السيرفر.', true);
    if (!m.kickable) return ok(i, 'ما أقدر أطرده.', true);
    if (m.roles.highest.position >= i.member.roles.highest.position && i.user.id !== i.guild.ownerId) return ok(i, 'رتبته أعلى منك أو تساويك.', true);
    await m.kick(`${i.user.tag}: ${reason}`);
    return ok(i, text(i.guildId, 'kick', '👢 تم طرد {user}\n**السبب:** {reason}', { user: `<@${m.id}>`, reason, mod: `<@${i.user.id}>` }));
  },
};
