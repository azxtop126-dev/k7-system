const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ok } = require('../util');
module.exports = {
  data: new SlashCommandBuilder().setName('role').setDescription('إدارة الرتب / Manage roles')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((c) => c.setName('add').setDescription('اعطاء رتبة').addUserOption((o) => o.setName('user').setDescription('العضو').setRequired(true)).addRoleOption((o) => o.setName('role').setDescription('الرتبة').setRequired(true)))
    .addSubcommand((c) => c.setName('remove').setDescription('سحب رتبة').addUserOption((o) => o.setName('user').setDescription('العضو').setRequired(true)).addRoleOption((o) => o.setName('role').setDescription('الرتبة').setRequired(true))),
  async execute(i) {
    const m = i.options.getMember('user'), r = i.options.getRole('role');
    if (!m) return ok(i, 'العضو مو موجود.', true);
    if (r.managed || r.position >= i.guild.members.me.roles.highest.position) return ok(i, 'ما أقدر أتحكم بهذي الرتبة (أعلى مني).', true);
    if (r.position >= i.member.roles.highest.position && i.user.id !== i.guild.ownerId) return ok(i, 'الرتبة أعلى منك أو تساويك.', true);
    if (i.options.getSubcommand() === 'add') { await m.roles.add(r); return ok(i, `✅ تم إعطاء ${r} لـ <@${m.id}>`); }
    await m.roles.remove(r); return ok(i, `✅ تم سحب ${r} من <@${m.id}>`);
  },
};
