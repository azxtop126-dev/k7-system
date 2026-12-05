const { SlashCommandBuilder, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../db');
const S = require('../lib/suggest');
const { ok, embed, isAdmin } = require('../util');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('suggest').setDescription('صندوق الاقتراحات / Suggestions')
    .addSubcommand((c) => c.setName('send').setDescription('إرسال اقتراح').addStringOption((o) => o.setName('text').setDescription('اقتراحك').setRequired(true).setMaxLength(1500)))
    .addSubcommand((c) => c.setName('setup').setDescription('تحديد روم الاقتراحات').addChannelOption((o) => o.setName('channel').setDescription('الروم').addChannelTypes(ChannelType.GuildText).setRequired(true)))
    .addSubcommand((c) => c.setName('panel').setDescription('إرسال زر الاقتراح')
      .addChannelOption((o) => o.setName('channel').setDescription('الروم (افتراضي الحالي)'))
      .addStringOption((o) => o.setName('description').setDescription('نص اللوحة')))
    .addSubcommand((c) => c.setName('accept').setDescription('قبول اقتراح')
      .addIntegerOption((o) => o.setName('id').setDescription('رقم الاقتراح').setRequired(true))
      .addStringOption((o) => o.setName('note').setDescription('ملاحظة')))
    .addSubcommand((c) => c.setName('deny').setDescription('رفض اقتراح')
      .addIntegerOption((o) => o.setName('id').setDescription('رقم الاقتراح').setRequired(true))
      .addStringOption((o) => o.setName('note').setDescription('سبب الرفض'))),

  async execute(i) {
    const sub = i.options.getSubcommand(), g = i.guild;
    if (sub !== 'send' && !isAdmin(i)) return ok(i, 'تحتاج صلاحية Manage Server.', true);

    if (sub === 'send') {
      const id = await S.post(g, i.user, i.options.getString('text'));
      return ok(i, id ? `تم إرسال اقتراحك (#${id}) ✅` : 'قناة الاقتراحات مو محددة بعد.', true);
    }
    if (sub === 'setup') { const ch = i.options.getChannel('channel'); db.setSettings(g.id, { suggest: { channel: ch.id } }); return ok(i, `✅ روم الاقتراحات: ${ch}`, true); }
    if (sub === 'panel') {
      const ch = i.options.getChannel('channel') || i.channel;
      const btn = new ButtonBuilder().setCustomId('sugg:open').setLabel('إرسال اقتراح').setEmoji('💡').setStyle(ButtonStyle.Secondary);
      await ch.send({ embeds: [embed(i.options.getString('description') || 'عندك فكرة؟ اضغط الزر واكتب اقتراحك.', '💡 صندوق الاقتراحات')], components: [new ActionRowBuilder().addComponents(btn)] });
      return ok(i, `تم إرسال الزر في ${ch} ✅`, true);
    }
    if (sub === 'accept' || sub === 'deny') {
      const id = i.options.getInteger('id'), row = db.suggGet(id);
      if (!row || row.guild_id !== g.id) return ok(i, 'ما لقيت الاقتراح.', true);
      db.suggSetStatus(id, sub === 'accept' ? 'accepted' : 'denied', i.options.getString('note'));
      await S.refresh(g, id);
      const u = await i.client.users.fetch(row.user_id).catch(() => null);
      if (u) u.send({ embeds: [embed(`اقتراحك #${id} في **${g.name}** صار: **${sub === 'accept' ? 'مقبول ✅' : 'مرفوض ❌'}**${i.options.getString('note') ? `\n**ملاحظة:** ${i.options.getString('note')}` : ''}`)] }).catch(() => {});
      return ok(i, 'تم ✅', true);
    }
  },
};
