const { PermissionFlagsBits } = require('discord.js');
const P = require('../lib/protection');

const recent = new Map(); // key -> [{ts,id,ch}]
const LINK = /(https?:\/\/|www\.|discord(?:app)?\.(?:gg|com\/invite)\/)\S+/i;

module.exports = {
  name: 'messageCreate',
  async execute(msg) {
    if (!msg.guild || msg.author.bot || msg.webhookId || !msg.member) return;
    const prot = P.get(msg.guild.id);
    if (!prot.antispam.enabled && !prot.antilink.enabled) return;
    if (P.isTrusted(msg.guild, msg.author.id, prot)) return;
    if (msg.member.permissions.has(PermissionFlagsBits.Administrator)) return;

    // ---- Anti-Link ----
    if (prot.antilink.enabled && LINK.test(msg.content)
        && !prot.antilink.channels.includes(msg.channel.id)
        && !msg.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await msg.delete().catch(() => {});
      const n = await msg.channel.send({ content: `<@${msg.author.id}> ممنوع ارسال الروابط هنا.`, allowedMentions: { users: [msg.author.id] } }).catch(() => null);
      if (n) setTimeout(() => n.delete().catch(() => {}), 4000);
      if (prot.antilink.timeoutMin > 0 && msg.member.moderatable) await msg.member.timeout(prot.antilink.timeoutMin * 60000, 'K7 Anti-Link').catch(() => {});
      return;
    }

    // ---- Anti-Spam ----
    if (prot.antispam.enabled) {
      const key = `${msg.guild.id}:${msg.author.id}`;
      const now = Date.now();
      const arr = (recent.get(key) || []).filter((x) => now - x.ts < prot.antispam.seconds * 1000);
      arr.push({ ts: now, id: msg.id, ch: msg.channel.id });
      recent.set(key, arr);
      if (arr.length >= prot.antispam.messages) {
        recent.delete(key);
        if (msg.member.moderatable) await msg.member.timeout(prot.antispam.timeoutMin * 60000, 'K7 Anti-Spam').catch(() => {});
        const byCh = {};
        for (const x of arr) (byCh[x.ch] ||= []).push(x.id);
        for (const [ch, ids] of Object.entries(byCh)) {
          const c = msg.guild.channels.cache.get(ch);
          if (c) await c.bulkDelete(ids, true).catch(() => {});
        }
        const n = await msg.channel.send({ content: `<@${msg.author.id}> تم اعطاؤك ميوت ${prot.antispam.timeoutMin} دقيقة بسبب السبام.`, allowedMentions: { users: [msg.author.id] } }).catch(() => null);
        if (n) setTimeout(() => n.delete().catch(() => {}), 6000);
        await P.log(msg.guild, prot, `🚫 **Anti-Spam**\n**العضو:** <@${msg.author.id}>\n**الروم:** ${msg.channel}\n**العقوبة:** ميوت ${prot.antispam.timeoutMin} دقيقة`);
      }
    }
  },
};
