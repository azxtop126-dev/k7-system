const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const db = require('../db');
const { ok } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('welcome').setDescription('نظام الترحيب / Welcome system')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((c) => c.setName('set').setDescription('تحديد روم ورسالة الترحيب')
      .addChannelOption((o) => o.setName('channel').setDescription('الروم').addChannelTypes(ChannelType.GuildText).setRequired(true))
      .addStringOption((o) => o.setName('message').setDescription('المتغيرات: {user} {username} {server} {count}').setRequired(true)))
    .addSubcommand((c) => c.setName('toggle').setDescription('تشغيل / ايقاف'))
    .addSubcommand((c) => c.setName('test').setDescription('تجربة الترحيب عليك')),
  async execute(i) {
    const s = { enabled: false, channel: null, message: '', ...(db.getSettings(i.guildId).welcome || {}) };
    const sub = i.options.getSubcommand();
    if (sub === 'set') {
      s.channel = i.options.getChannel('channel').id; s.message = i.options.getString('message'); s.enabled = true;
      db.setSettings(i.guildId, { welcome: s }); return ok(i, 'تم حفظ الترحيب وتشغيله ✅', true);
    }
    if (sub === 'toggle') { s.enabled = !s.enabled; db.setSettings(i.guildId, { welcome: s }); return ok(i, s.enabled ? 'الترحيب **شغال** ✅' : 'الترحيب **متوقف** ⛔', true); }
    if (sub === 'test') { require('../events/guildMemberAdd').execute(i.member); return ok(i, 'تم ارسال تجربة.', true); }
  },
};
