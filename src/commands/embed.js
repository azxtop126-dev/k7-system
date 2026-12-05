const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { COLOR, ok } = require('../util');
module.exports = {
  data: new SlashCommandBuilder().setName('embed').setDescription('ارسال امبد اسود مخصص / Custom embed')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption((o) => o.setName('description').setDescription('النص (\\n لسطر جديد)').setRequired(true).setMaxLength(4000))
    .addStringOption((o) => o.setName('title').setDescription('العنوان').setMaxLength(250))
    .addStringOption((o) => o.setName('image').setDescription('رابط صورة كبيرة'))
    .addStringOption((o) => o.setName('thumbnail').setDescription('رابط صورة صغيرة'))
    .addStringOption((o) => o.setName('footer').setDescription('النص السفلي').setMaxLength(200))
    .addChannelOption((o) => o.setName('channel').setDescription('الروم (افتراضي الحالي)')),
  async execute(i) {
    const e = new EmbedBuilder().setColor(COLOR).setDescription(i.options.getString('description').replaceAll('\\n', '\n'));
    const t = i.options.getString('title'), im = i.options.getString('image'), th = i.options.getString('thumbnail'), f = i.options.getString('footer');
    if (t) e.setTitle(t); if (f) e.setFooter({ text: f });
    try { if (im) e.setImage(im); if (th) e.setThumbnail(th); } catch { return ok(i, 'رابط الصورة غير صحيح.', true); }
    await (i.options.getChannel('channel') || i.channel).send({ embeds: [e] }).catch(() => null);
    return ok(i, 'تم ✅', true);
  },
};
