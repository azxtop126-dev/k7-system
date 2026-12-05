const { MessageFlags } = require('discord.js');

module.exports = {
  name: 'interactionCreate',
  async execute(interaction, client) {
    try {
      if (interaction.isChatInputCommand()) {
        const cmd = client.commands.get(interaction.commandName);
        if (cmd) await cmd.execute(interaction, client);
      } else if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) {
        const h = client.interactions.get(interaction.customId.split(':')[0]);
        if (h) await h.execute(interaction, client);
      }
    } catch (e) {
      console.error('[interaction]', interaction.commandName || interaction.customId, e);
      const msg = { content: 'صار خطأ أثناء التنفيذ.', flags: MessageFlags.Ephemeral };
      if (interaction.replied || interaction.deferred) interaction.followUp(msg).catch(() => {});
      else interaction.reply(msg).catch(() => {});
    }
  },
};
