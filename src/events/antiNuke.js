const { AuditLogEvent } = require('discord.js');
const P = require('../lib/protection');

const defs = [
  ['channelDelete', AuditLogEvent.ChannelDelete, (c) => c.guild, (c) => c.id, 'حذف روم'],
  ['channelCreate', AuditLogEvent.ChannelCreate, (c) => c.guild, (c) => c.id, 'انشاء روم'],
  ['roleDelete', AuditLogEvent.RoleDelete, (r) => r.guild, (r) => r.id, 'حذف رتبة'],
  ['roleCreate', AuditLogEvent.RoleCreate, (r) => r.guild, (r) => r.id, 'انشاء رتبة'],
  ['guildBanAdd', AuditLogEvent.MemberBanAdd, (b) => b.guild, (b) => b.user.id, 'حظر عضو'],
  ['guildMemberRemove', AuditLogEvent.MemberKick, (m) => m.guild, (m) => m.id, 'طرد عضو'],
];

module.exports = defs.map(([name, type, getGuild, getTarget, label]) => ({
  name,
  async execute(arg) {
    const guild = getGuild(arg);
    if (!guild) return;
    const prot = P.get(guild.id);
    if (!prot.antinuke.enabled) return;

    const ex = await P.whoDid(guild, type, getTarget(arg));
    if (!ex || P.isTrusted(guild, ex.id, prot)) return;

    // تراجع عن الضرر فورا
    if (prot.antinuke.revert) {
      if (name === 'channelDelete') await arg.clone().catch(() => {});
      if (name === 'channelCreate' || name === 'roleCreate') await arg.delete('K7 Anti-Nuke').catch(() => {});
      if (name === 'guildBanAdd') await guild.members.unban(arg.user.id, 'K7 Anti-Nuke').catch(() => {});
    }

    const n = P.track(guild.id, ex.id, name, prot.antinuke.windowSec);
    if (n >= prot.antinuke.limit) {
      const done = await P.punish(guild, ex.id, prot.antinuke.punishment, `K7 Anti-Nuke: ${label} x${n}`);
      await P.log(guild, prot, `🚨 **محاولة تخريب**\n**المنفذ:** <@${ex.id}> (${ex.tag})\n**العملية:** ${label} × ${n}\n**العقوبة (${prot.antinuke.punishment}):** ${done ? 'تمت ✅' : 'فشلت ❌ (تأكد ان رتبة البوت أعلى)'}`);
    } else {
      await P.log(guild, prot, `⚠️ **عملية مشبوهة**\n**المنفذ:** <@${ex.id}>\n**العملية:** ${label} (${n}/${prot.antinuke.limit})`);
    }
  },
}));
