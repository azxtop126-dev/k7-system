const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');
const { embed } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('warnings').setDescription('عرض تحذيرات عضو / View warnings')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('العضو').setRequired(true)),
  async execute(i) {
    const u = i.options.getUser('user');
    const w = db.getWarns(i.guildId, u.id);
    const body = w.length
      ? w.slice(-15).map((x, n) => `**${n + 1}.** ${x.reason} — <@${x.mod_id}> — <t:${Math.floor(x.at / 1000)}:R>`).join('\n')
      : 'ما عليه أي تحذيرات.';
    return i.reply({ embeds: [embed(body, `تحذيرات ${u.tag} (${w.length})`)], ephemeral: true });
  },
};
