const { AttachmentBuilder } = require('discord.js');
const db = require('../db');

const fill = (s, m) => s.replaceAll('{user}', `<@${m.id}>`).replaceAll('{displayname}', m.displayName).replaceAll('{username}', m.user.username)
  .replaceAll('{server}', m.guild.name).replaceAll('{count}', m.guild.memberCount);

module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    const s = db.getSettings(member.guild.id).welcome;
    if (!s || !s.enabled || !s.channel) return;
    const ch = member.guild.channels.cache.get(s.channel);
    if (!ch) return;

    const text = s.message ? fill(s.message, member) : '';
    const content = `${s.mention === false ? '' : `<@${member.id}> `}${text}`.trim();
    const payload = { allowedMentions: { users: [member.id] } };
    if (content) payload.content = content;

    if (s.useImage) {
      try {
        const { render } = require('../lib/welcomeImage');
        const buf = await render(s.image, {
          guildId: member.guild.id, avatarUrl: member.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }),
          displayName: member.displayName, username: member.user.username, server: member.guild.name, count: member.guild.memberCount,
        });
        payload.files = [new AttachmentBuilder(buf, { name: 'welcome.png' })];
      } catch (e) { console.error('[welcome image]', e.message); }
    }
    if (!payload.content && !payload.files) return;
    ch.send(payload).catch(() => {});
  },
};
