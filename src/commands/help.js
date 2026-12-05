const { SlashCommandBuilder } = require('discord.js');
const { embed } = require('../util');
module.exports = {
  data: new SlashCommandBuilder().setName('help').setDescription('قائمة الاوامر / Commands list'),
  async execute(i) {
    const lines = [...i.client.commands.values()].map((c) => `**/${c.data.name}** — ${c.data.description}`).sort();
    return i.reply({ embeds: [embed(lines.join('\n').slice(0, 4000), `K7 System — ${lines.length} أمر`)], ephemeral: true });
  },
};
