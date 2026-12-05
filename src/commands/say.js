const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { embed } = require('../util');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('say').setDescription('البوت يكتب رسالة / Make the bot say something')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption((o) => o.setName('message').setDescription('الرسالة (استخدم \\n لسطر جديد)').setRequired(true))
    .addStringOption((o) => o.setName('mention').setDescription('منشن').addChoices(
      { name: 'بدون', value: 'none' }, { name: '@everyone', value: 'everyone' }, { name: '@here', value: 'here' }))
    .addUserOption((o) => o.setName('user').setDescription('منشن شخص'))
    .addRoleOption((o) => o.setName('role').setDescription('منشن رتبة'))
    .addBooleanOption((o) => o.setName('embed').setDescription('امبد اسود'))
    .addChannelOption((o) => o.setName('channel').setDescription('الروم (افتراضي الحالي)')),

  async execute(i) {
    const message = i.options.getString('message').replaceAll('\\n', '\n');
    const mention = i.options.getString('mention') || 'none';
    const user = i.options.getUser('user');
    const role = i.options.getRole('role');
    const channel = i.options.getChannel('channel') || i.channel;

    const prefix = [mention === 'everyone' ? '@everyone' : mention === 'here' ? '@here' : '', user ? `<@${user.id}>` : '', role ? `<@&${role.id}>` : '']
      .filter(Boolean).join(' ');

    // everyone يحتاج صلاحية من المستخدم نفسه
    const canEveryone = i.memberPermissions.has(PermissionFlagsBits.MentionEveryone);
    const parse = [];
    if (canEveryone && mention !== 'none') parse.push('everyone');
    const allowedMentions = { parse, users: user ? [user.id] : [], roles: role ? [role.id] : [] };

    const payload = i.options.getBoolean('embed')
      ? { content: prefix || undefined, embeds: [embed(message)], allowedMentions }
      : { content: `${prefix}\n${message}`.trim(), allowedMentions };

    await channel.send(payload);
    await i.reply({ content: 'تم ✅', ephemeral: true });
  },
};
