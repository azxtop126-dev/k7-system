require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, Collection, Partials } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,              // Privileged
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,            // Privileged
    GatewayIntentBits.GuildModeration,           // حظر/طرد (للحماية)
    GatewayIntentBits.GuildExpressions,          // ايموجيات السيرفر
  ],
  partials: [Partials.Channel, Partials.Message],
});

const load = (dir) => fs.readdirSync(path.join(__dirname, dir)).filter((f) => f.endsWith('.js')).map((f) => require(path.join(__dirname, dir, f)));

client.commands = new Collection();
for (const cmd of load('commands')) client.commands.set(cmd.data.name, cmd);

client.interactions = new Collection();
for (const h of load('interactions')) client.interactions.set(h.prefix, h);

for (const mod of load('events')) {
  for (const ev of [].concat(mod)) {
    client[ev.once ? 'once' : 'on'](ev.name, (...args) => {
      Promise.resolve(ev.execute(...args, client)).catch((e) => console.error(`[event:${ev.name}]`, e));
    });
  }
}

process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
process.on('uncaughtException', (e) => console.error('[uncaughtException]', e));

client.login(process.env.TOKEN);
require('http').createServer((_, res) => res.end('OK')).listen(process.env.PORT || 3000);