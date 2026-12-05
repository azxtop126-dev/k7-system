const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const db = require('../db');
const { ok } = require('../util');

module.exports = {
  data: new SlashCommandBuilder().setName('logs').setDescription('روم اللوقات (رسائل محذوفة/معدلة، دخول/خروج)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption((o) => o.setName('channel').setDescription('الروم (اتركه فاضي للإيقاف)').addChannelTypes(ChannelType.GuildText)),
  async execute(i) {
    const ch = i.options.getChannel('channel');
    db.setSettings(i.guildId, { logs: { channel: ch ? ch.id : null } });
    return ok(i, ch ? `✅ اللوقات في ${ch}` : 'تم إيقاف اللوقات.', true);
  },
};
