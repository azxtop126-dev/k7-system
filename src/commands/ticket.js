const { SlashCommandBuilder, PermissionFlagsBits: PF, ChannelType, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../db');
const T = require('../lib/ticket');
const { ok, embed, resolveEmoji, toComponentEmoji, isAdmin } = require('../util');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticket').setDescription('نظام التذاكر / Ticket system')
    .addSubcommand((c) => c.setName('setup').setDescription('إعداد التذاكر')
      .addChannelOption((o) => o.setName('category').setDescription('كاتيقوري التذاكر').addChannelTypes(ChannelType.GuildCategory).setRequired(true))
      .addChannelOption((o) => o.setName('logs').setDescription('روم لوق التذاكر والترانسكربت').addChannelTypes(ChannelType.GuildText).setRequired(true))
      .addRoleOption((o) => o.setName('role').setDescription('رتبة الدعم').setRequired(true))
      .addIntegerOption((o) => o.setName('max').setDescription('أقصى تذاكر مفتوحة للشخص (افتراضي 1)').setMinValue(1).setMaxValue(10)))
    .addSubcommand((c) => c.setName('category-add').setDescription('إضافة قسم للسلكت منيو')
      .addStringOption((o) => o.setName('label').setDescription('اسم القسم').setRequired(true).setMaxLength(80))
      .addStringOption((o) => o.setName('description').setDescription('وصف قصير').setMaxLength(90))
      .addStringOption((o) => o.setName('emoji').setDescription('ايموجي (عادي او :اسم:)')))
    .addSubcommand((c) => c.setName('category-remove').setDescription('حذف قسم').addStringOption((o) => o.setName('label').setDescription('اسم القسم').setRequired(true)))
    .addSubcommand((c) => c.setName('category-list').setDescription('عرض الأقسام'))
    .addSubcommand((c) => c.setName('panel').setDescription('إرسال لوحة فتح التذاكر')
      .addChannelOption((o) => o.setName('channel').setDescription('الروم (افتراضي الحالي)'))
      .addStringOption((o) => o.setName('title').setDescription('عنوان اللوحة').setMaxLength(200))
      .addStringOption((o) => o.setName('description').setDescription('نص اللوحة (\\n لسطر جديد)').setMaxLength(1500)))
    .addSubcommand((c) => c.setName('add').setDescription('إضافة شخص للتذكرة').addUserOption((o) => o.setName('user').setDescription('الشخص').setRequired(true)))
    .addSubcommand((c) => c.setName('remove').setDescription('إزالة شخص من التذكرة').addUserOption((o) => o.setName('user').setDescription('الشخص').setRequired(true)))
    .addSubcommand((c) => c.setName('rename').setDescription('تغيير اسم التذكرة').addStringOption((o) => o.setName('name').setDescription('الاسم الجديد').setRequired(true).setMaxLength(90)))
    .addSubcommand((c) => c.setName('claim').setDescription('استلام التذكرة'))
    .addSubcommand((c) => c.setName('close').setDescription('إغلاق التذكرة').addStringOption((o) => o.setName('reason').setDescription('السبب'))),

  async execute(i) {
    const sub = i.options.getSubcommand(), g = i.guild, c = T.cfg(g.id);
    const adminSubs = ['setup', 'category-add', 'category-remove', 'category-list', 'panel'];
    if (adminSubs.includes(sub) && !isAdmin(i)) return ok(i, 'تحتاج صلاحية Manage Server.', true);

    if (sub === 'setup') {
      c.category = i.options.getChannel('category').id; c.logChannel = i.options.getChannel('logs').id;
      c.supportRole = i.options.getRole('role').id; c.max = i.options.getInteger('max') ?? c.max;
      T.saveCfg(g.id, c);
      return ok(i, `✅ تم الإعداد\nالكاتيقوري: <#${c.category}>\nاللوق: <#${c.logChannel}>\nرتبة الدعم: <@&${c.supportRole}>\nالحد: ${c.max}\n\nالحين أضف أقسام بـ \`/ticket category-add\` ثم أرسل اللوحة بـ \`/ticket panel\``, true);
    }
    if (sub === 'category-add') {
      if (c.categories.length >= 25) return ok(i, 'الحد الأقصى 25 قسم.', true);
      const emojiIn = i.options.getString('emoji');
      const emoji = emojiIn ? await resolveEmoji(g, emojiIn) : null;
      if (emojiIn && !emoji) return ok(i, 'ما قدرت أتعرف على الايموجي. جرّب ايموجي عادي أو اسم ايموجي موجود في السيرفر.', true);
      c.categories.push({ id: `c${Date.now().toString(36)}`, label: i.options.getString('label'), description: i.options.getString('description') || null, emoji });
      T.saveCfg(g.id, c);
      return ok(i, `تمت إضافة القسم **${i.options.getString('label')}** ✅ (الأقسام: ${c.categories.length})`, true);
    }
    if (sub === 'category-remove') {
      const label = i.options.getString('label'); const before = c.categories.length;
      c.categories = c.categories.filter((x) => x.label !== label); T.saveCfg(g.id, c);
      return ok(i, before !== c.categories.length ? 'تم الحذف ✅' : 'ما لقيت قسم بهذا الاسم.', true);
    }
    if (sub === 'category-list') return i.reply({ embeds: [embed(c.categories.map((x, n) => `**${n + 1}.** ${x.emoji || ''} ${x.label}${x.description ? ` — ${x.description}` : ''}`).join('\n') || 'ما فيه أقسام (يستخدم قسم افتراضي "الدعم الفني").', 'أقسام التذاكر')], ephemeral: true });

    if (sub === 'panel') {
      if (!c.logChannel) return ok(i, 'سوِّ `/ticket setup` أول.', true);
      const ch = i.options.getChannel('channel') || i.channel;
      const cats = c.categories.length ? c.categories : [{ id: 'support', label: 'الدعم الفني', description: 'فتح تذكرة دعم', emoji: '🎫' }];
      const menu = new StringSelectMenuBuilder().setCustomId('ticket:open').setPlaceholder('اختر نوع التذكرة').addOptions(cats.map((x) => {
        const opt = { label: x.label, value: x.id }; if (x.description) opt.description = x.description; if (x.emoji) opt.emoji = toComponentEmoji(x.emoji); return opt;
      }));
      const e = embed((i.options.getString('description') || 'اختر القسم المناسب من القائمة تحت لفتح تذكرة، وانتظر الفريق.').replaceAll('\\n', '\n'), i.options.getString('title') || '🎫 الدعم الفني');
      await ch.send({ embeds: [e], components: [new ActionRowBuilder().addComponents(menu)] });
      return ok(i, `تم إرسال اللوحة في ${ch} ✅`, true);
    }

    // ---- أوامر داخل التذكرة ----
    const t = db.ticketGet(i.channelId);
    if (!t || t.closed) return ok(i, 'هذا الأمر يشتغل داخل تذكرة فقط.', true);
    if (!T.isStaff(i.member, c) && !(sub === 'close' && i.user.id === t.user_id)) return ok(i, 'هذا الأمر للإدارة فقط.', true);

    if (sub === 'add') { const u = i.options.getUser('user'); await i.channel.permissionOverwrites.edit(u.id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true }); return ok(i, `تمت إضافة <@${u.id}>`); }
    if (sub === 'remove') { const u = i.options.getUser('user'); if (u.id === t.user_id) return ok(i, 'ما تقدر تشيل صاحب التذكرة.', true); await i.channel.permissionOverwrites.delete(u.id); return ok(i, `تمت إزالة <@${u.id}>`); }
    if (sub === 'rename') { await i.channel.setName(i.options.getString('name')); return ok(i, 'تم تغيير الاسم ✅'); }
    if (sub === 'claim') { if (t.claimed_by) return ok(i, `مستلمة من <@${t.claimed_by}>`, true); db.ticketClaim(i.channelId, i.user.id); return ok(i, `🙋 <@${i.user.id}> استلم التذكرة.`); }
    if (sub === 'close') { await i.reply({ embeds: [embed('🔒 جاري الإغلاق وحفظ النسخة...')] }); return T.closeTicket(i.channel, i.user, i.options.getString('reason')); }
  },
};
