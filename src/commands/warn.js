const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');
const { ok, text, embed } = require('../util');

// عقوبات تلقائية (تتعدل لاحقا من الموقع)
const AUTO = { timeoutAt: 3, timeoutMinutes: 60, kickAt: 5 };

module.exports = {
  data: new SlashCommandBuilder().setName('warn').setDescription('تحذير عضو / Warn a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('العضو').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('السبب')),
  async execute(i) {
    const m = i.options.getMember('user'), reason = i.options.getString('reason') || 'بدون سبب';
    if (!m) return ok(i, 'العضو مو موجود.', true);
    if (m.user.bot) return ok(i, 'ما تقدر تحذر بوت.', true);
    db.addWarn(i.guildId, m.id, i.user.id, reason);
    const count = db.getWarns(i.guildId, m.id).length;
    let extra = '';
    if (count >= AUTO.kickAt && m.kickable) { await m.kick(`وصل ${count} تحذيرات`).catch(() => {}); extra = `\n⚠️ تم طرده تلقائياً (${count} تحذيرات)`; }
    else if (count >= AUTO.timeoutAt && m.moderatable) { await m.timeout(AUTO.timeoutMinutes * 60000, `وصل ${count} تحذيرات`).catch(() => {}); extra = `\n⚠️ ميوت تلقائي ${AUTO.timeoutMinutes} دقيقة`; }
    m.send({ embeds: [embed(`تم تحذيرك في **${i.guild.name}**\n**السبب:** ${reason}\n**عدد تحذيراتك:** ${count}`)] }).catch(() => {});
    return ok(i, text(i.guildId, 'warn', '⚠️ تم تحذير {user}\n**السبب:** {reason}\n**التحذيرات:** {count}', { user: `<@${m.id}>`, reason, count, mod: `<@${i.user.id}>` }) + extra);
  },
};
