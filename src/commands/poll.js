const { SlashCommandBuilder } = require('discord.js');
const { embed } = require('../util');
const NUM = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
module.exports = {
  data: new SlashCommandBuilder().setName('poll').setDescription('تصويت / Poll')
    .addStringOption((o) => o.setName('question').setDescription('السؤال').setRequired(true).setMaxLength(250))
    .addStringOption((o) => o.setName('options').setDescription('الخيارات مفصولة بـ | (اتركها فاضية = نعم/لا)')),
  async execute(i) {
    const raw = i.options.getString('options');
    const opts = raw ? raw.split('|').map((x) => x.trim()).filter(Boolean).slice(0, 10) : null;
    if (opts && opts.length < 2) return i.reply({ content: 'حط خيارين على الأقل مفصولين بـ |', ephemeral: true });
    const body = opts ? opts.map((o, n) => `${NUM[n]} ${o}`).join('\n') : '👍 نعم\n👎 لا';
    await i.reply({ embeds: [embed(body, `📊 ${i.options.getString('question')}`)] });
    const m = await i.fetchReply();
    for (const e of opts ? NUM.slice(0, opts.length) : ['👍', '👎']) await m.react(e).catch(() => {});
  },
};
