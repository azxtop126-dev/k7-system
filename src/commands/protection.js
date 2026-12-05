const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const P = require('../lib/protection');
const { ok, embed } = require('../util');

const onoff = (b) => (b ? '✅ شغال' : '⛔ متوقف');
const enabledOpt = (c) => c.addBooleanOption((o) => o.setName('enabled').setDescription('تشغيل / ايقاف'));
const int = (c, name, desc, min, max) => c.addIntegerOption((o) => o.setName(name).setDescription(desc).setMinValue(min).setMaxValue(max));
const PUN = [{ name: 'حظر', value: 'ban' }, { name: 'طرد', value: 'kick' }, { name: 'سحب كل الرتب', value: 'strip' }];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('protection').setDescription('نظام الحماية / Protection system')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((c) => c.setName('status').setDescription('عرض حالة الحماية'))
    .addSubcommand((c) => int(int(enabledOpt(c.setName('antinuke').setDescription('حماية من التخريب (حذف رومات/رتب، باند جماعي)')), 'limit', 'عدد العمليات المسموح قبل العقوبة', 1, 20), 'window', 'خلال كم ثانية', 5, 300)
      .addStringOption((o) => o.setName('punishment').setDescription('العقوبة').addChoices(...PUN))
      .addBooleanOption((o) => o.setName('revert').setDescription('التراجع عن التخريب تلقائياً (استرجاع الرومات...)')))
    .addSubcommand((c) => int(int(enabledOpt(c.setName('antiraid').setDescription('حماية من الهجوم الجماعي (دخول كثير)')), 'joins', 'عدد الداخلين', 2, 50), 'seconds', 'خلال كم ثانية', 3, 120)
      .addStringOption((o) => o.setName('action').setDescription('العقوبة').addChoices({ name: 'طرد', value: 'kick' }, { name: 'حظر', value: 'ban' }))
      .addIntegerOption((o) => o.setName('min_account_days').setDescription('أقل عمر حساب بالأيام (0 = بدون)').setMinValue(0).setMaxValue(365)))
    .addSubcommand((c) => int(int(enabledOpt(c.setName('antispam').setDescription('حماية من السبام')), 'messages', 'عدد الرسائل', 3, 30), 'seconds', 'خلال كم ثانية', 2, 30)
      .addIntegerOption((o) => o.setName('timeout_min').setDescription('مدة الميوت بالدقائق').setMinValue(1).setMaxValue(1440)))
    .addSubcommand((c) => enabledOpt(c.setName('antilink').setDescription('منع الروابط')).addIntegerOption((o) => o.setName('timeout_min').setDescription('ميوت عند الرابط بالدقائق (0 = بدون)').setMinValue(0).setMaxValue(1440)))
    .addSubcommand((c) => enabledOpt(c.setName('antibot').setDescription('منع اضافة البوتات من غير الوايت ليست')))
    .addSubcommand((c) => c.setName('link-channel').setDescription('روم مسموح فيه الروابط')
      .addChannelOption((o) => o.setName('channel').setDescription('الروم').setRequired(true))
      .addBooleanOption((o) => o.setName('allow').setDescription('سماح (افتراضي نعم) / منع')))
    .addSubcommand((c) => c.setName('whitelist-add').setDescription('اضافة شخص موثوق للوايت ليست').addUserOption((o) => o.setName('user').setDescription('الشخص').setRequired(true)))
    .addSubcommand((c) => c.setName('whitelist-remove').setDescription('ازالة من الوايت ليست').addUserOption((o) => o.setName('user').setDescription('الشخص').setRequired(true)))
    .addSubcommand((c) => c.setName('whitelist-list').setDescription('عرض الوايت ليست'))
    .addSubcommand((c) => c.setName('log').setDescription('روم لوق الحماية').addChannelOption((o) => o.setName('channel').setDescription('الروم').addChannelTypes(ChannelType.GuildText).setRequired(true)))
    .addSubcommand((c) => c.setName('panic').setDescription('قفل كل رومات الكتابة فوراً'))
    .addSubcommand((c) => c.setName('unpanic').setDescription('فتح الرومات بعد الطوارئ')),

  async execute(i) {
    const g = i.guild, sub = i.options.getSubcommand(), prot = P.get(g.id);
    const o = i.options;
    const set = (obj, map) => { for (const [opt, key, type] of map) { const v = type === 'b' ? o.getBoolean(opt) : type === 'i' ? o.getInteger(opt) : o.getString(opt); if (v !== null) obj[key] = v; } };
    const done = (m) => { P.save(g.id, prot); return ok(i, m, true); };

    if (sub === 'antinuke') { set(prot.antinuke, [['enabled', 'enabled', 'b'], ['limit', 'limit', 'i'], ['window', 'windowSec', 'i'], ['punishment', 'punishment', 's'], ['revert', 'revert', 'b']]); return done(`Anti-Nuke: ${onoff(prot.antinuke.enabled)}\nالحد: **${prot.antinuke.limit}** خلال **${prot.antinuke.windowSec}ث** | العقوبة: **${prot.antinuke.punishment}** | تراجع: ${prot.antinuke.revert ? 'نعم' : 'لا'}`); }
    if (sub === 'antiraid') { set(prot.antiraid, [['enabled', 'enabled', 'b'], ['joins', 'joins', 'i'], ['seconds', 'seconds', 'i'], ['action', 'action', 's'], ['min_account_days', 'minAccountDays', 'i']]); return done(`Anti-Raid: ${onoff(prot.antiraid.enabled)}\n**${prot.antiraid.joins}** داخلين خلال **${prot.antiraid.seconds}ث** → ${prot.antiraid.action} | أقل عمر حساب: ${prot.antiraid.minAccountDays} يوم`); }
    if (sub === 'antispam') { set(prot.antispam, [['enabled', 'enabled', 'b'], ['messages', 'messages', 'i'], ['seconds', 'seconds', 'i'], ['timeout_min', 'timeoutMin', 'i']]); return done(`Anti-Spam: ${onoff(prot.antispam.enabled)}\n**${prot.antispam.messages}** رسائل خلال **${prot.antispam.seconds}ث** → ميوت **${prot.antispam.timeoutMin}** دقيقة`); }
    if (sub === 'antilink') { set(prot.antilink, [['enabled', 'enabled', 'b'], ['timeout_min', 'timeoutMin', 'i']]); return done(`Anti-Link: ${onoff(prot.antilink.enabled)} | ميوت: ${prot.antilink.timeoutMin} دقيقة`); }
    if (sub === 'antibot') { set(prot.antibot, [['enabled', 'enabled', 'b']]); return done(`Anti-Bot: ${onoff(prot.antibot.enabled)}`); }
    if (sub === 'link-channel') {
      const ch = o.getChannel('channel'); const allow = o.getBoolean('allow') ?? true;
      prot.antilink.channels = prot.antilink.channels.filter((x) => x !== ch.id);
      if (allow) prot.antilink.channels.push(ch.id);
      return done(allow ? `الروابط مسموحة الحين في ${ch}` : `الروابط ممنوعة الحين في ${ch}`);
    }
    if (sub === 'whitelist-add') { const u = o.getUser('user'); if (!prot.whitelist.includes(u.id)) prot.whitelist.push(u.id); return done(`تمت اضافة <@${u.id}> للوايت ليست (ما تنطبق عليه الحماية)`); }
    if (sub === 'whitelist-remove') { const u = o.getUser('user'); prot.whitelist = prot.whitelist.filter((x) => x !== u.id); return done(`تمت ازالة <@${u.id}>`); }
    if (sub === 'whitelist-list') return i.reply({ embeds: [embed(prot.whitelist.map((x) => `<@${x}>`).join('\n') || 'فاضية (المالك دائماً موثوق)', 'Whitelist')], ephemeral: true });
    if (sub === 'log') { prot.logChannel = o.getChannel('channel').id; return done(`لوق الحماية: <#${prot.logChannel}>`); }

    if (sub === 'status') {
      const e = embed(
        `**Anti-Nuke:** ${onoff(prot.antinuke.enabled)} — ${prot.antinuke.limit}/${prot.antinuke.windowSec}ث → ${prot.antinuke.punishment}\n` +
        `**Anti-Raid:** ${onoff(prot.antiraid.enabled)} — ${prot.antiraid.joins}/${prot.antiraid.seconds}ث → ${prot.antiraid.action}\n` +
        `**Anti-Spam:** ${onoff(prot.antispam.enabled)} — ${prot.antispam.messages}/${prot.antispam.seconds}ث\n` +
        `**Anti-Link:** ${onoff(prot.antilink.enabled)}\n**Anti-Bot:** ${onoff(prot.antibot.enabled)}\n` +
        `**اللوق:** ${prot.logChannel ? `<#${prot.logChannel}>` : '—'}\n**الوايت ليست:** ${prot.whitelist.length} شخص`, '🛡️ K7 Protection');
      return i.reply({ embeds: [e], ephemeral: true });
    }

    if (sub === 'panic' || sub === 'unpanic') {
      await i.deferReply({ ephemeral: true });
      let n = 0;
      for (const ch of g.channels.cache.filter((c) => c.type === ChannelType.GuildText).values()) {
        await ch.permissionOverwrites.edit(g.roles.everyone, { SendMessages: sub === 'panic' ? false : null }).then(() => n++).catch(() => {});
      }
      await P.log(g, prot, `${sub === 'panic' ? '🚨 تم قفل' : '🔓 تم فتح'} **${n}** روم بواسطة <@${i.user.id}>`);
      return i.editReply({ embeds: [embed(`${sub === 'panic' ? 'تم قفل' : 'تم فتح'} **${n}** روم.`)] });
    }
  },
};
