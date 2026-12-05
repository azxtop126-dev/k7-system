const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ok, text } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('timeout').setDescription('ميوت مؤقت / Timeout a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('العضو').setRequired(true))
    .addIntegerOption((o) => o.setName('minutes').setDescription('الدقائق (0 = فك)').setMinValue(0).setMaxValue(40320).setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('السبب')),
  async execute(i) {
    const m = i.options.getMember('user'), mins = i.options.getInteger('minutes'), reason = i.options.getString('reason') || 'بدون سبب';
    if (!m) return ok(i, 'العضو مو موجود.', true);
    if (!m.moderatable) return ok(i, 'ما أقدر أعطيه تايم اوت.', true);
    if (m.roles.highest.position >= i.member.roles.highest.position && i.user.id !== i.guild.ownerId) return ok(i, 'رتبته أعلى منك أو تساويك.', true);
    await m.timeout(mins ? mins * 60000 : null, `${i.user.tag}: ${reason}`);
    return ok(i, mins
      ? text(i.guildId, 'timeout', '🔇 تم ميوت {user} لمدة {count} دقيقة\n**السبب:** {reason}', { user: `<@${m.id}>`, count: mins, reason, mod: `<@${i.user.id}>` })
      : `🔊 تم فك الميوت عن <@${m.id}>`);
  },
};
