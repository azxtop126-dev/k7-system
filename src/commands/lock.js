const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ok, text } = require('../util');

const make = (name, desc, allow, fallback) => ({
  data: new SlashCommandBuilder().setName(name).setDescription(desc)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption((o) => o.setName('channel').setDescription('الروم (افتراضي الحالي)')),
  async execute(i) {
    const ch = i.options.getChannel('channel') || i.channel;
    await ch.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: allow });
    return ok(i, text(i.guildId, name, fallback, { user: `${ch}` }));
  },
});
module.exports = make('lock', 'قفل روم / Lock channel', false, '🔒 تم قفل {user}');
module.exports.__unlock = make('unlock', 'فتح روم / Unlock channel', null, '🔓 تم فتح {user}');
