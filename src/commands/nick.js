const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ok } = require('../util');
module.exports = {
  data: new SlashCommandBuilder().setName('nick').setDescription('تغيير نك نيم / Change nickname')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
    .addUserOption((o) => o.setName('user').setDescription('العضو').setRequired(true))
    .addStringOption((o) => o.setName('nickname').setDescription('الاسم الجديد (فاضي = ازالة)').setMaxLength(32)),
  async execute(i) {
    const m = i.options.getMember('user');
    if (!m || !m.manageable) return ok(i, 'ما أقدر أغير اسمه.', true);
    await m.setNickname(i.options.getString('nickname') || null);
    return ok(i, 'تم ✅');
  },
};
