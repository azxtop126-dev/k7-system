const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const db = require('../db');
const { ok, embed } = require('../util');

const get = (g) => ({ enabled: false, message: '', embed: false, reply: true, cooldown: 10, deleteAfter: 0, whitelist: [], roleWhitelist: [], ...(db.getSettings(g).autoreply || {}) });
const save = (g, v) => db.setSettings(g, { autoreply: v });

module.exports = {
  data: new SlashCommandBuilder()
    .setName('autoreply').setDescription('الرد التلقائي على أي رسالة / Auto responder')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((c) => c.setName('set').setDescription('تحديد رسالة الرد')
      .addStringOption((o) => o.setName('message').setDescription('نص الرد').setRequired(true))
      .addBooleanOption((o) => o.setName('embed').setDescription('ارسالها كامبد اسود'))
      .addBooleanOption((o) => o.setName('reply').setDescription('رد على الرسالة (افتراضي نعم)')))
    .addSubcommand((c) => c.setName('toggle').setDescription('تشغيل / ايقاف'))
    .addSubcommand((c) => c.setName('cooldown').setDescription('الكولداون بالثواني لكل روم')
      .addIntegerOption((o) => o.setName('seconds').setDescription('ثواني').setMinValue(0).setMaxValue(3600).setRequired(true)))
    .addSubcommand((c) => c.setName('delete-after').setDescription('حذف الرد بعد ثواني (0 = بدون)')
      .addIntegerOption((o) => o.setName('seconds').setDescription('ثواني').setMinValue(0).setMaxValue(3600).setRequired(true)))
    .addSubcommand((c) => c.setName('whitelist-add').setDescription('روم ما يرد فيه')
      .addChannelOption((o) => o.setName('channel').setDescription('الروم').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.PublicThread).setRequired(true)))
    .addSubcommand((c) => c.setName('whitelist-remove').setDescription('ازالة روم من الوايت ليست')
      .addChannelOption((o) => o.setName('channel').setDescription('الروم').setRequired(true)))
    .addSubcommand((c) => c.setName('role-add').setDescription('رتبة ما يرد على اعضائها')
      .addRoleOption((o) => o.setName('role').setDescription('الرتبة').setRequired(true)))
    .addSubcommand((c) => c.setName('role-remove').setDescription('ازالة رتبة من الوايت ليست')
      .addRoleOption((o) => o.setName('role').setDescription('الرتبة').setRequired(true)))
    .addSubcommand((c) => c.setName('list').setDescription('عرض الاعدادات')),

  async execute(i) {
    const g = i.guildId, s = get(g), sub = i.options.getSubcommand();
    if (sub === 'set') {
      s.message = i.options.getString('message');
      s.embed = i.options.getBoolean('embed') ?? s.embed;
      s.reply = i.options.getBoolean('reply') ?? s.reply;
      save(g, s); return ok(i, 'تم حفظ رسالة الرد ✅', true);
    }
    if (sub === 'toggle') { s.enabled = !s.enabled; save(g, s); return ok(i, s.enabled ? 'تم **تشغيل** الرد التلقائي ✅' : 'تم **ايقاف** الرد التلقائي ⛔', true); }
    if (sub === 'cooldown') { s.cooldown = i.options.getInteger('seconds'); save(g, s); return ok(i, `الكولداون: **${s.cooldown}** ثانية`, true); }
    if (sub === 'delete-after') { s.deleteAfter = i.options.getInteger('seconds'); save(g, s); return ok(i, `الحذف التلقائي: **${s.deleteAfter}** ثانية`, true); }
    if (sub === 'whitelist-add') { const c = i.options.getChannel('channel'); if (!s.whitelist.includes(c.id)) s.whitelist.push(c.id); save(g, s); return ok(i, `تمت اضافة ${c} للوايت ليست`, true); }
    if (sub === 'whitelist-remove') { const c = i.options.getChannel('channel'); s.whitelist = s.whitelist.filter((x) => x !== c.id); save(g, s); return ok(i, `تمت ازالة ${c}`, true); }
    if (sub === 'role-add') { const r = i.options.getRole('role'); if (!s.roleWhitelist.includes(r.id)) s.roleWhitelist.push(r.id); save(g, s); return ok(i, `تمت اضافة ${r} للوايت ليست`, true); }
    if (sub === 'role-remove') { const r = i.options.getRole('role'); s.roleWhitelist = s.roleWhitelist.filter((x) => x !== r.id); save(g, s); return ok(i, `تمت ازالة ${r}`, true); }
    if (sub === 'list') {
      const e = embed(
        `**الحالة:** ${s.enabled ? 'شغال ✅' : 'متوقف ⛔'}\n**الرسالة:** ${s.message || '—'}\n**امبد:** ${s.embed ? 'نعم' : 'لا'} | **ريبلاي:** ${s.reply ? 'نعم' : 'لا'}\n**كولداون:** ${s.cooldown}ث | **حذف بعد:** ${s.deleteAfter}ث\n**رومات الوايت ليست:** ${s.whitelist.map((x) => `<#${x}>`).join(' ') || '—'}\n**رتب الوايت ليست:** ${s.roleWhitelist.map((x) => `<@&${x}>`).join(' ') || '—'}`,
        'Auto Responder');
      return i.reply({ embeds: [e], ephemeral: true });
    }
  },
};
