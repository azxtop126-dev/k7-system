const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { embed } = require('../util');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const running = new Set();

module.exports = {
  data: new SlashCommandBuilder().setName('broadcast').setDescription('برودكاست خاص للأعضاء مع منشن / DM broadcast')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((o) => o.setName('message').setDescription('الرسالة (\\n لسطر جديد)').setRequired(true))
    .addRoleOption((o) => o.setName('role').setDescription('رتبة معينة (افتراضي الكل)'))
    .addBooleanOption((o) => o.setName('mention').setDescription('منشن الشخص في الرسالة (افتراضي نعم)'))
    .addStringOption((o) => o.setName('image').setDescription('رابط صورة')),
  async execute(i) {
    if (running.has(i.guildId)) return i.reply({ content: 'فيه برودكاست شغال حالياً.', ephemeral: true });
    running.add(i.guildId);
    await i.deferReply({ ephemeral: true });
    try {
      const role = i.options.getRole('role'), mention = i.options.getBoolean('mention') ?? true, image = i.options.getString('image');
      const members = (await i.guild.members.fetch()).filter((m) => !m.user.bot && (!role || m.roles.cache.has(role.id)));
      const e = embed(i.options.getString('message').replaceAll('\\n', '\n'), i.guild.name);
      if (image) { try { e.setImage(image); } catch {} }
      await i.editReply(`بدأ البرودكاست لـ **${members.size}** عضو... (رسالة كل 1.5 ثانية عشان ما يتبند البوت)`);
      let sent = 0, failed = 0;
      for (const m of members.values()) {
        await m.send({ content: mention ? `<@${m.id}>` : undefined, embeds: [e] }).then(() => sent++).catch(() => failed++);
        await sleep(1500);
      }
      await i.followUp({ content: `انتهى ✅ وصلت: **${sent}** | فشلت (الخاص مقفل): **${failed}**`, ephemeral: true });
    } finally { running.delete(i.guildId); }
  },
};
