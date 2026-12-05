const { ActivityType } = require('discord.js');
module.exports = {
  name: 'clientReady',
  once: true,
  execute(client) {
    console.log(`K7 System online as ${client.user.tag}`);
    client.user.setActivity('K7 System', { type: ActivityType.Watching });
  },
};
