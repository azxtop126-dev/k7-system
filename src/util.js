const { EmbedBuilder } = require('discord.js');
const db = require('./db');

const COLOR = 0x010101; // اسود (الاسود الصافي 000000 ما يظهر بلون في ديسكورد)

const embed = (description, title) => {
  const e = new EmbedBuilder().setColor(COLOR).setDescription(description);
  if (title) e.setTitle(title);
  return e;
};

function text(guildId, cmd, fallback, vars = {}) {
  let t = db.getText(guildId, cmd) ?? fallback;
  for (const [k, v] of Object.entries(vars)) t = t.replaceAll(`{${k}}`, String(v));
  return t;
}

const ok = (i, msg, ephemeral = false) => i.reply({ embeds: [embed(msg)], ephemeral });

// يقبل: ايموجي عادي ❤️ | <:name:id> | :name: | name | :emoji_58~1:  (ويدور عليه في ايموجيات السيرفر)
async function resolveEmoji(guild, input) {
  if (!input) return null;
  input = String(input).trim();
  if (/^<a?:\w+:\d+>$/.test(input)) return input;
  const m = input.match(/^:?(\w+)(?:~\d+)?:?$/);
  if (m && /[a-zA-Z_]/.test(m[1])) {
    if (!guild) return null;
    await guild.emojis.fetch().catch(() => {});
    const e = guild.emojis.cache.find((x) => x.name.toLowerCase() === m[1].toLowerCase());
    return e ? e.toString() : null;
  }
  return /[^\x00-\x7F]/.test(input) ? input : null;
}

// يحول الايموجي لصيغة تقبلها الازرار والسلكت منيو
function toComponentEmoji(str) {
  const m = String(str).match(/^<(a?):(\w+):(\d+)>$/);
  return m ? { id: m[3], name: m[2], animated: !!m[1] } : { name: str };
}

const isAdmin = (i) => i.memberPermissions.has('ManageGuild');

module.exports = { embed, text, ok, COLOR, resolveEmoji, toComponentEmoji, isAdmin };
