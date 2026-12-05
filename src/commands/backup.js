const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, OverwriteType } = require('discord.js');
const db = require('../db');
const { ok, embed } = require('../util');

const KEEP = [ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildCategory, ChannelType.GuildAnnouncement];

function snapshot(guild) {
  const roles = guild.roles.cache.filter((r) => !r.managed && r.id !== guild.id).sort((a, b) => a.position - b.position)
    .map((r) => ({ name: r.name, color: r.color, hoist: r.hoist, mentionable: r.mentionable, permissions: r.permissions.bitfield.toString() }));
  const channels = guild.channels.cache.filter((c) => KEEP.includes(c.type)).sort((a, b) => a.rawPosition - b.rawPosition)
    .map((c) => ({
      name: c.name, type: c.type, parent: c.parent?.name || null, topic: c.topic || null, nsfw: !!c.nsfw,
      rateLimitPerUser: c.rateLimitPerUser || 0, userLimit: c.userLimit || 0,
      overwrites: [...c.permissionOverwrites.cache.values()].filter((o) => o.type === OverwriteType.Role)
        .map((o) => ({ role: guild.roles.cache.get(o.id)?.name, allow: o.allow.bitfield.toString(), deny: o.deny.bitfield.toString() })).filter((o) => o.role),
    }));
  return { roles, channels };
}

async function restore(guild, data) {
  let rc = 0, cc = 0;
  for (const r of data.roles) {
    if (guild.roles.cache.some((x) => x.name === r.name)) continue;
    await guild.roles.create({ name: r.name, color: r.color, hoist: r.hoist, mentionable: r.mentionable, permissions: BigInt(r.permissions), reason: 'K7 Backup restore' }).then(() => rc++).catch(() => {});
  }
  const mkOw = (ows) => ows.map((o) => {
    const role = o.role === '@everyone' ? guild.roles.everyone : guild.roles.cache.find((x) => x.name === o.role);
    return role ? { id: role.id, allow: BigInt(o.allow), deny: BigInt(o.deny) } : null;
  }).filter(Boolean);

  for (const c of data.channels.filter((x) => x.type === ChannelType.GuildCategory)) {
    if (guild.channels.cache.some((x) => x.type === ChannelType.GuildCategory && x.name === c.name)) continue;
    await guild.channels.create({ name: c.name, type: c.type, permissionOverwrites: mkOw(c.overwrites) }).then(() => cc++).catch(() => {});
  }
  for (const c of data.channels.filter((x) => x.type !== ChannelType.GuildCategory)) {
    const parent = c.parent ? guild.channels.cache.find((x) => x.type === ChannelType.GuildCategory && x.name === c.parent) : null;
    if (guild.channels.cache.some((x) => x.type === c.type && x.name === c.name && (x.parentId || null) === (parent?.id || null))) continue;
    const opts = { name: c.name, type: c.type, parent: parent?.id, permissionOverwrites: mkOw(c.overwrites) };
    if (c.type === ChannelType.GuildVoice) { if (c.userLimit) opts.userLimit = c.userLimit; }
    else { if (c.topic) opts.topic = c.topic; opts.nsfw = c.nsfw; if (c.rateLimitPerUser) opts.rateLimitPerUser = c.rateLimitPerUser; }
    await guild.channels.create(opts).then(() => cc++).catch(() => {});
  }
  return { rc, cc };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('backup').setDescription('نسخ احتياطي للرومات والرتب / Server backup')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((c) => c.setName('create').setDescription('عمل نسخة احتياطية الحين').addStringOption((o) => o.setName('name').setDescription('اسم النسخة')))
    .addSubcommand((c) => c.setName('list').setDescription('عرض النسخ'))
    .addSubcommand((c) => c.setName('restore').setDescription('استرجاع (يرجع المحذوف بدون ما يحذف شي موجود)').addIntegerOption((o) => o.setName('id').setDescription('رقم النسخة').setRequired(true)))
    .addSubcommand((c) => c.setName('delete').setDescription('حذف نسخة').addIntegerOption((o) => o.setName('id').setDescription('رقم النسخة').setRequired(true))),

  async execute(i) {
    const sub = i.options.getSubcommand(), g = i.guild;
    if (sub === 'create') {
      const snap = snapshot(g);
      const id = db.backupAdd(g.id, i.options.getString('name') || `backup-${new Date().toISOString().slice(0, 10)}`, snap);
      return ok(i, `✅ تم حفظ النسخة **#${id}**\nرتب: **${snap.roles.length}** | رومات: **${snap.channels.length}**`, true);
    }
    if (sub === 'list') {
      const rows = db.backupList(g.id);
      return i.reply({ embeds: [embed(rows.map((r) => `**#${r.id}** — ${r.name} — <t:${Math.floor(r.at / 1000)}:R>`).join('\n') || 'ما فيه نسخ.', 'النسخ الاحتياطية')], ephemeral: true });
    }
    if (sub === 'delete') return ok(i, db.backupDelete(g.id, i.options.getInteger('id')) ? 'تم الحذف ✅' : 'ما لقيت النسخة.', true);
    if (sub === 'restore') {
      const b = db.backupGet(g.id, i.options.getInteger('id'));
      if (!b) return ok(i, 'ما لقيت النسخة.', true);
      await i.deferReply({ ephemeral: true });
      await i.editReply({ embeds: [embed('⏳ جاري الاسترجاع... ممكن ياخذ دقائق عشان حدود ديسكورد.')] });
      const { rc, cc } = await restore(g, b.data);
      return i.followUp({ embeds: [embed(`✅ انتهى الاسترجاع\nرتب مرجعة: **${rc}** | رومات مرجعة: **${cc}**\nملاحظة: ترتيب الرتب لازم تضبطه يدوياً.`)], ephemeral: true });
    }
  },
};
