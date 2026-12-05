const { AuditLogEvent } = require('discord.js');
const P = require('../lib/protection');
const db = require('../db');

const joins = new Map();
const lastAlert = new Map();

module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    const guild = member.guild;
    const prot = P.get(guild.id);

    // ---- Anti-Bot ----
    if (member.user.bot) {
      if (prot.antibot.enabled) {
        const ex = await P.whoDid(guild, AuditLogEvent.BotAdd, member.id);
        if (!ex || !P.isTrusted(guild, ex.id, prot)) {
          await member.kick('K7 Anti-Bot').catch(() => {});
          if (ex && !P.isTrusted(guild, ex.id, prot)) await P.punish(guild, ex.id, 'strip', 'K7 Anti-Bot');
          await P.log(guild, prot, `🤖 **تم طرد بوت غير مصرح**\n**البوت:** ${member.user.tag}\n**أضافه:** ${ex ? `<@${ex.id}>` : 'غير معروف'}`);
        }
      }
      return;
    }

    // ---- Anti-Raid ----
    if (prot.antiraid.enabled) {
      const ageDays = (Date.now() - member.user.createdTimestamp) / 86400000;
      let reason = null;
      if (prot.antiraid.minAccountDays > 0 && ageDays < prot.antiraid.minAccountDays) reason = `حساب جديد (${ageDays.toFixed(1)} يوم)`;

      const now = Date.now();
      const arr = (joins.get(guild.id) || []).filter((t) => now - t < prot.antiraid.seconds * 1000);
      arr.push(now); joins.set(guild.id, arr);
      if (arr.length >= prot.antiraid.joins) reason = reason || `دخول جماعي (${arr.length} خلال ${prot.antiraid.seconds}ث)`;

      if (reason) {
        const done = await P.punish(guild, member.id, prot.antiraid.action, `K7 Anti-Raid: ${reason}`);
        if (now - (lastAlert.get(guild.id) || 0) > 30000) {
          lastAlert.set(guild.id, now);
          await P.log(guild, prot, `🚨 **Anti-Raid**\n**السبب:** ${reason}\n**العقوبة (${prot.antiraid.action}):** ${done ? 'تمت ✅' : 'فشلت ❌'}\nاستخدم \`/protection panic\` لقفل السيرفر لو الهجوم مستمر.`);
        }
        if (done) return;
      }
    }

    // ---- Auto Role ----
    const ar = db.getSettings(guild.id).autorole;
    if (ar?.role) await member.roles.add(ar.role, 'K7 Auto Role').catch(() => {});
  },
};
