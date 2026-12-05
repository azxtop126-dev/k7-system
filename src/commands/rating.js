const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../db');
const { ok, embed, resolveEmoji } = require('../util');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rating').setDescription('نظام التقييم / Rating system')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((c) => c.setName('setup').setDescription('روم التقييمات والايموجي')
      .addChannelOption((o) => o.setName('channel').setDescription('روم ينرسل فيه التقييم').addChannelTypes(ChannelType.GuildText).setRequired(true))
      .addStringOption((o) => o.setName('emoji').setDescription('الايموجي (مثال: :emoji_58: أو ❤️). افتراضي ❤️'))
      .addStringOption((o) => o.setName('extra_emoji').setDescription('ايموجي ثاني يضاف معه')))
    .addSubcommand((c) => c.setName('panel').setDescription('إرسال زر التقييم')
      .addChannelOption((o) => o.setName('channel').setDescription('الروم (افتراضي الحالي)'))
      .addStringOption((o) => o.setName('title').setDescription('عنوان'))
      .addStringOption((o) => o.setName('description').setDescription('نص (\\n لسطر جديد)')))
    .addSubcommand((c) => c.setName('status').setDescription('عرض الإعدادات')),

  async execute(i) {
    const sub = i.options.getSubcommand(), g = i.guild;
    const s = { channel: null, emoji: '❤️', extraEmoji: null, ...(db.getSettings(g.id).rating || {}) };

    if (sub === 'setup') {
      const eIn = i.options.getString('emoji'), xIn = i.options.getString('extra_emoji');
      if (eIn) { const e = await resolveEmoji(g, eIn); if (!e) return ok(i, 'ما لقيت الايموجي. لازم يكون ايموجي عادي، أو ايموجي مخصص موجود في سيرفر البوت فيه.', true); s.emoji = e; }
      if (xIn) { const e = await resolveEmoji(g, xIn); if (!e) return ok(i, 'ما لقيت الايموجي الإضافي.', true); s.extraEmoji = e; }
      s.channel = i.options.getChannel('channel').id;
      db.setSettings(g.id, { rating: s });
      return ok(i, `✅ تم الحفظ\nروم التقييمات: <#${s.channel}>\nالايموجي: ${s.emoji} ${s.extraEmoji || ''}\n\nالحين أرسل الزر بـ \`/rating panel\``, true);
    }
    if (sub === 'status') return i.reply({ embeds: [embed(`**الروم:** ${s.channel ? `<#${s.channel}>` : '—'}\n**الايموجي:** ${s.emoji} ${s.extraEmoji || ''}`, 'التقييم')], ephemeral: true });

    if (sub === 'panel') {
      if (!s.channel) return ok(i, 'سوِّ `/rating setup` أول.', true);
      const ch = i.options.getChannel('channel') || i.channel;
      const btn = new ButtonBuilder().setCustomId(`rate:open:${g.id}`).setLabel('تقييم').setEmoji('⭐').setStyle(ButtonStyle.Secondary);
      await ch.send({ embeds: [embed((i.options.getString('description') || 'اضغط الزر وشاركنا تقييمك لخدماتنا.').replaceAll('\\n', '\n'), i.options.getString('title') || '⭐ قيّمنا')], components: [new ActionRowBuilder().addComponents(btn)] });
      return ok(i, `تم إرسال زر التقييم في ${ch} ✅`, true);
    }
  },
};
