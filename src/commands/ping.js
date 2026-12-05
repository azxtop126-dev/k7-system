const { SlashCommandBuilder } = require('discord.js');
const { ok } = require('../util');
module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('سرعة البوت / Bot latency'),
  async execute(i) { return ok(i, `🏓 **${Math.round(i.client.ws.ping)}ms**`); },
};
