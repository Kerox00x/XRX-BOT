
require('dotenv').config();
const { baslatMacTakibi } = require('./maclar');

const fs = require('node:fs');
const path = require('node:path');
const Jimp = require('jimp');

const {
    Client,
    GatewayIntentBits,
    Events,
    AuditLogEvent,
    REST,
    Routes,
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState
} = require('@discordjs/voice');

const ffmpegPath = process.platform === 'android'
  ? '/data/data/com.termux/files/usr/bin/ffmpeg'
  : require('ffmpeg-static');


const ECONOMY_FILE = path.join(__dirname, 'xrx_ekonomi.json');

const OWNER_ID = '1020319483891568712';
const KAYITLI_ROL_ID = '1574079359055040674';
const YETKILI_ROL_ID = '1502581042140155985';

async function rolKontrol(interaction, rolId) {
    if (
        interaction.user.id !== OWNER_ID &&
        !interaction.member.roles.cache.has(rolId)
    ) {
        await interaction.reply({
            content: '❌ Bu komutu kullanma yetkin yok.',
            ephemeral: true
        });
        return false;
    }

    return true;
}

let economy = { users: {} };

if (fs.existsSync(ECONOMY_FILE)) {
    try {
        economy = JSON.parse(fs.readFileSync(ECONOMY_FILE, 'utf8'));
    } catch {
        economy = { users: {} };
    }
}

economy.users ??= {};

function getUserData(userId) {
    if (!economy.users[userId]) {
        economy.users[userId] = {
            balance: 0,
            lastDaily: 0
        };
    }

    if (economy.users[userId].creditDebt === undefined) {
        economy.users[userId].creditDebt = 0;
    }

    return economy.users[userId];
}


function saveEconomy() {

    for (const [userId, data] of Object.entries(economy.users)) {
        if (data.creditDebt > 0 && data.balance > 2000) {
            data.balance -= 1250;
            data.creditDebt = 0;

            const channelId = data.creditChannelId;

            client.channels.fetch(channelId).then(channel => {
                if (!channel || !channel.isTextBased()) return;

                channel.send({
                    content:
                        `🏦 **XRX BANK | KREDİ BİLGİLENDİRMESİ**\n` +
                        `━━━━━━━━━━━━━━━━━━\n\n` +
                        `👤 **Müşteri:** <@${userId}>\n` +
                        `💳 **Ödenen borç:** 1.250 Coin\n` +
                        `💰 **Kalan bakiye:** ${data.balance.toLocaleString('tr-TR')} Coin\n\n` +
                        `📋 Kredi borcun tamamen kapatıldı.\n\n` +
                        `✅ **XRX BANK — BORÇ BAŞARIYLA ÖDENDİ**\n` +
                        `━━━━━━━━━━━━━━━━━━`,
                    allowedMentions: { users: [userId] }
                });
            }).catch(console.error);

            delete data.creditChannelId;
        }
    }

    fs.writeFileSync(
        ECONOMY_FILE,
        JSON.stringify(economy, null, 2)
    );
}


const MUSIC_VOICE_CHANNEL_ID = '1565642176564695140';

const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits
} = require('discord.js');

const ticketCategories = [
  {
    label: 'Discord Sorunu',
    description: 'Discord ile ilgili sorunlar',
    value: 'discord',
    emoji: '🎮'
  },
  {
    label: 'Üye Şikâyeti',
    description: 'Bir üyeyi şikâyet et',
    value: 'uye',
    emoji: '🚨'
  },
  {
    label: 'Yetkili Şikâyeti',
    description: 'Bu ticket yalnızca Owner yetkilileri tarafından görüntülenir.',
    value: 'yetkili',
    emoji: '⚖️'
  },
  {
    label: 'Diğer',
    description: 'Diğer destek talepleri',
    value: 'diger',
    emoji: '🎫'
  }
];

const ticketMenu = new ActionRowBuilder()
  .addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('xrx_ticket_select')
      .setPlaceholder('📋 Bir kategori seç')
      .addOptions(ticketCategories)
  );

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ]
});
let musicConnection = null;
let musicPlayer = null;
let currentStation = null;

const MUSIC_STATIONS = {
  xrx_music_trrap: {
    name: 'Türkçe Rap',
    url: 'https://stream.xradio.com.tr:8770/stream'
  },
  xrx_music_trpop: {
    name: 'Türkçe Pop',
    url: 'RADYO_YAYIN_ADRESI'
  },
  xrx_music_foreign: {
    name: 'Yabancı Rap',
    url: 'RADYO_YAYIN_ADRESI'
  }
};

// Mesaj sayıları sadece RAM'de tutulur, dosyaya kaydedilmez.
let messageCounts = {};



// XRX Anti-Spam — geçici bellek, dosyaya kayıt yok
const spamTracker = new Map();

const SPAM_WINDOW_MS = 6000;
const SPAM_LIMIT = 5;
const SPAM_RESET_MS = 10 * 60 * 1000; // 10 dakika

// Slash komutu

   const commands = [
    new SlashCommandBuilder()
    .setName('blackjack')
    .setDescription('XRX Blackjack oyununu başlatır')
    .addIntegerOption(option =>
        option
            .setName('bahis')
.setDescription('1-10.000 arası gösterim miktarı (Coin kullanılmaz)')
.setRequired(true)
.setMinValue(1)
.setMaxValue(10000)
    ),
    new SlashCommandBuilder()
    .setName('parasil')
    .setDescription('Bir üyeden XRX Coin siler')
    .addUserOption(option =>
        option.setName('uye')
            .setDescription('Parasından kesilecek üye')
            .setRequired(true)
    )
    .addIntegerOption(option =>
        option.setName('miktar')
            .setDescription('Silinecek Coin miktarı')
            .setRequired(true)
            .setMinValue(1)
    ),
    new SlashCommandBuilder()
        .setName('mesajlar')
        .setDescription('En çok mesaj atan ilk 10 üyeyi gösterir'),


  new SlashCommandBuilder()
    .setName('tas-kagit-makas')
    .setDescription('XRX Taş Kağıt Makas oyununu başlatır'),
    new SlashCommandBuilder()
        .setName('guvenlik')
        .setDescription('Bir Discord hesabının güvenlik risklerini kontrol eder')
        .addUserOption(option =>
            option
                .setName('uye')
                .setDescription('Kontrol edilecek Discord üyesi')
                .setRequired(true)
                
        ),
            new SlashCommandBuilder()
        .setName('ticketpanel')
        .setDescription('XRX destek panelini oluşturur'),

    new SlashCommandBuilder()
        .setName('etkinlik')
        .setDescription('Yeni bir XRX etkinliği oluşturur')
        .addStringOption(option =>
            option
                .setName('ad')
                .setDescription('Etkinliğin adı')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                        .setName('odul')
        .setDescription('Etkinliğin ödülü')
        .setRequired(true)
)
.addIntegerOption(option =>
    option
        .setName('sure')
        .setDescription('Etkinlik kaç dakika sürecek?')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(10080)
),

        
    new SlashCommandBuilder()
        .setName('etkinlikbitir')
        .setDescription('Etkinliği bitirir ve kazananı duyurur')
        .addStringOption(option =>
            option
                .setName('kazanan')
                .setDescription('Kazanan kişinin Discord kullanıcı IDsi')
                .setRequired(true)
        ),
            new SlashCommandBuilder()
        .setName('başvurupanel')
        .setDescription('XRX özel rol başvuru panelini oluşturur'),


    new SlashCommandBuilder()
        .setName('bakiye')
        .setDescription('XRX Coin bakiyeni gösterir'),

    new SlashCommandBuilder()
        .setName('gunluk')
        .setDescription('Günlük 1000 XRX Coin ödülünü alır'),

    new SlashCommandBuilder()
        .setName('paraver')
        .setDescription('Bir üyeye XRX Coin verir')
        .addUserOption(option =>
            option.setName('uye')
                .setDescription('Para verilecek üye')
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option.setName('miktar')
                .setDescription('Verilecek Coin miktarı')
                .setRequired(true)
                .setMinValue(1)
        ),

    new SlashCommandBuilder()
        .setName('top10')
        .setDescription('En zengin 10 XRX üyesini gösterir'),

        new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Bir üyeye uyarı verir')
    .addUserOption(option =>
        option.setName('uye')
            .setDescription('WARN alacak üye')
            .setRequired(true)
    )
    .addStringOption(option =>
        option.setName('seviye')
            .setDescription('WARN seviyesini seç')
            .setRequired(true)
            .addChoices(
                { name: 'WARN 1', value: 'WARN 1' },
                { name: 'WARN 2', value: 'WARN 2' },
            )
    )
    .addStringOption(option =>
        option.setName('sebep')
            .setDescription('WARN sebebi')
            .setRequired(true)
    ),

new SlashCommandBuilder()
    .setName('warnsil')
    .setDescription('Üyenin WARN kayıtlarını siler')
    .addUserOption(option =>
        option.setName('uye')
            .setDescription('WARN kaydı silinecek üye')
            .setRequired(true)
    ),
    new SlashCommandBuilder()
    .setName('kredi')
    .setDescription('XRX Bankadan 1.250 Coin kredi alır'),

             new SlashCommandBuilder()
        .setName('musicpanel')
        .setDescription('XRX müzik panelini oluşturur')
        ,
new SlashCommandBuilder()
    .setName('oyunrolpanel')
    .setDescription('XRX oyun rol panelini oluşturur')
        
];

client.once(Events.ClientReady, async () => {
  console.log(`${client.user.tag} aktif oldu!`);

  if (!process.env.GUILD_ID) {
    console.error('.env dosyasında GUILD_ID eksik!');
    return;
  }

  try {
    const rest = new REST({ version: '10' })
      .setToken(process.env.DISCORD_TOKEN);
console.log('KAYDEDİLECEK KOMUTLAR:', commands.map(c => c.name));
    await rest.put(
      Routes.applicationGuildCommands(
        client.user.id,
        process.env.GUILD_ID
      ),
      { body: commands.map(command => command.toJSON()) }
    );

    console.log('XRX komutları başarıyla kaydedildi!');
  } catch (error) {
    console.error('Komut kaydedilemedi:', error);
  }
});


// Hoş geldin mesajı
client.on(Events.GuildMemberAdd, member => {
  const kanal = member.guild.systemChannel;

  if (kanal) {
    kanal.send(`Hoş geldin ${member}! XRX ailesine hoş geldin!`);
  }
});

// Mesajları say ve eski cevapları koru
client.on(Events.MessageCreate, async message => {
  if (message.author.bot || !message.guild) return;
    // XRX ANTİ-SPAM
  const spamKey = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();

  let spam = spamTracker.get(spamKey);

  if (!spam) {
    spam = {
      recent: [],
      violations: 0,
      lastViolationAt: 0,
      active: false
    };

    spamTracker.set(spamKey, spam);
  }

  // Son 3 saniyedeki mesajları tut
  spam.recent = spam.recent.filter(
    item => now - item.time < SPAM_WINDOW_MS
  );

  spam.recent.push({
    time: now,
    message: message
  });

  if (spam.recent.length < SPAM_LIMIT) {
    spam.active = false;
  }

  // 3 saniyede 5 mesaj: yalnızca bir kez ceza ver
  if (spam.recent.length >= SPAM_LIMIT && !spam.active) {
    spam.active = true;

    // Son ihlalden 10 dakika geçtiyse ceza sayacını sıfırla
    if (now - spam.lastViolationAt >= SPAM_RESET_MS) {
      spam.violations = 0;
    }

    spam.violations++;
    spam.lastViolationAt = now;

    const ceza = Math.min(spam.violations, 3);

    // Spam yapan üyenin son mesajlarını sil
    await message.channel.bulkDelete(
      spam.recent.map(item => item.message),
      true
    ).catch(error => {
      console.error('XRX Anti-Spam mesaj silme hatası:', error);
    });

    if (ceza >= 3) {
      let timeoutBasarili = false;

      try {
        await message.member.timeout(
          5 * 60 * 1000,
          'XRX Anti-Spam: 3. ihlal'
        );

        timeoutBasarili = true;
      } catch (error) {
        console.error('XRX Anti-Spam timeout hatası:', error);
      }

      await message.channel.send(
        `🔨 **XRX | Anti-Spam**\n` +
        `👤 Üye: ${message.author}\n` +
        `⚠️ Ceza: **3/3**\n` +
        `📝 Sebep: Mesaj spamı\n` +
        (timeoutBasarili
          ? '⏳ **5 dakika zaman aşımı uygulandı.**'
          : '❌ Timeout uygulanamadı. Botun izinlerini kontrol edin.')
      ).catch(() => {});

      // Üçüncü cezadan sonra yeni seri için sıfırla
      spam.violations = 0;
    } else {
      await message.channel.send(
        `⚠️ **XRX | Anti-Spam**\n` +
        `👤 Üye: ${message.author}\n` +
        `⚠️ Ceza: **3/${ceza}**\n` +
        `📝 Sebep: Mesaj spamı\n` +
        (ceza === 1
          ? 'İlk ihlal: Uyarı verildi.'
          : 'İkinci ihlal: Son uyarı!')
      ).catch(() => {});
    }
  }
  
  const guildId = message.guild.id;
  
  const userId = message.author.id;

  if (!messageCounts[guildId]) {
    messageCounts[guildId] = {};
  }

  messageCounts[guildId][userId] =
    (messageCounts[guildId][userId] || 0) + 1;

  
  const yazi = message.content.trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i');

  if (['sa', 'naber'].includes(yazi)) {
  if (yazi === 'sa') message.reply('Aleyküm selam');
  if (yazi === 'naber') message.reply('İyilik senden');
}

if (['günaydın', 'gunaydin', 'günaydin', 'gunaydın'].includes(yazi)) {
  message.reply('Günaydın Uykucu ☀️');
}
});



client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'warn') return;

    if (!interaction.member.roles.cache.some(role =>
        WARN_YETKILILERI.includes(role.id)
    )) {
        return interaction.reply({
            content: '❌ Bu komutu kullanma yetkin yok.',
            ephemeral: true
        });
    }

    const uye = interaction.options.getUser('uye');
    const seviye = interaction.options.getString('seviye');
    const sebep = interaction.options.getString('sebep');

    if (uye.bot) {
        return interaction.reply({
            content: '❌ Botlara WARN veremezsin.',
            ephemeral: true
        });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
        const member = await interaction.guild.members.fetch(uye.id);

        const secilenRol = seviye === 'WARN 1'
            ? WARN_1_ROL_ID
            : WARN_2_ROL_ID;

        await member.roles.remove([WARN_1_ROL_ID, WARN_2_ROL_ID]);
        await member.roles.add(secilenRol);

        if (!warnlar[uye.id]) warnlar[uye.id] = [];

        warnlar[uye.id].push({
            seviye,
            sebep,
            yetkili: interaction.user.id,
            tarih: Date.now()
        });

        saveWarnlar();

        const toplamWarn = warnlar[uye.id].length;
        const kanal = await interaction.guild.channels.fetch(WARN_KANAL_ID);

        if (!kanal || !kanal.isTextBased()) {
            throw new Error('WARN kanalı bulunamadı veya yazı kanalı değil.');
        }

        await kanal.send(
            `⚠️ **XRX WARN SİSTEMİ**\n\n` +
            `👤 **WARN Alan Üye:** ${uye}\n` +
            `🛡️ **WARN Veren Yetkili:** ${interaction.user}\n` +
            `🔰 **WARN Seviyesi:** ${seviye}\n` +
            `📌 **Sebep:** ${sebep}\n` +
            `🔢 **Toplam WARN:** ${toplamWarn}`
        );

        await interaction.editReply(
            `✅ ${uye} kullanıcısına **${seviye}** verildi.`
        );

    } catch (error) {
        console.error('WARN HATASI:', error);

        await interaction.editReply(
            '❌ WARN işlemi başarısız. Botun rol ve kanal izinlerini kontrol et.'
        );
    }
});
client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'warnsil') return;

    if (!interaction.member.roles.cache.has('1502581042140155985')) {
        return interaction.reply({
            content: '❌ Bu komutu kullanma yetkin yok.',
            ephemeral: true
        });
    }

    const uye = interaction.options.getUser('uye');

    await interaction.deferReply({ ephemeral: true });

    try {
        const member = await interaction.guild.members.fetch(uye.id);

        await member.roles.remove([WARN_1_ROL_ID, WARN_2_ROL_ID]);

        delete warnlar[uye.id];
        saveWarnlar();

        const kanal = await interaction.guild.channels.fetch(WARN_KANAL_ID);

        if (kanal) {
            await kanal.send(
                `🗑️ **XRX WARN SİLİNDİ**\n` +
                `👤 **Üye:** ${uye}\n` +
                `🛡️ **Silen Yetkili:** ${interaction.user}\n` +
                `📌 **İşlem:** WARN kayıtları ve WARN rolleri silindi.`
            );
        }

        await interaction.editReply(`✅ ${uye} kullanıcısının WARN kayıtları silindi.`);
    } catch (error) {
        console.error('WARN SİLME HATASI:', error);
        await interaction.editReply('❌ WARN silinemedi. Botun rol izinlerini kontrol et.');
    }
});

// /mesajlar komutu
// /bakiye komutu
// /gunluk komutu
// /paraver komutu
// /top10 komutu
// /parasil komutu
client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'parasil') return;

    if (!await rolKontrol(interaction, YETKILI_ROL_ID)) return;

    const uye = interaction.options.getUser('uye');
    const miktar = interaction.options.getInteger('miktar');
    const data = getUserData(uye.id);

    if (data.balance < miktar) {
        return interaction.reply({
            content: '❌ Bu üyenin yeterli XRX Coin bakiyesi yok.',
            ephemeral: true
        });
    }

    data.balance -= miktar;
    saveEconomy();

    await interaction.reply({
        content: `✅ ${uye} kullanıcısından **${miktar.toLocaleString('tr-TR')} XRX Coin** silindi.`
    });
});

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'top10') return;

    if (!await rolKontrol(interaction, '1574079359055040674')) return;

    const siralama = Object.entries(economy.users)
        .sort((a, b) => b[1].balance - a[1].balance)
        .slice(0, 10);

    if (siralama.length === 0) {
        return interaction.reply({
            content: 'Henüz sıralamada kimse yok.'
        });
    }

    const liste = siralama.map(([userId, data], index) =>
        `**${index + 1}.** <@${userId}> — **${data.balance.toLocaleString('tr-TR')} Coin**`
    ).join('\n');

    await interaction.reply({
        content: `🏆 **XRX TOP 10 ZENGİNLER**\n\n${liste}`
    });
});
client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'paraver') return;

    if (interaction.user.id !== OWNER_ID) {
        return interaction.reply({
            content: '❌ Bu komutu sadece sunucu sahibi kullanabilir.',
            ephemeral: true
        });
    }

    const uye = interaction.options.getUser('uye');
    const miktar = interaction.options.getInteger('miktar');

    const data = getUserData(uye.id);
    data.balance += miktar;
    saveEconomy();

    await interaction.reply({
        content: `✅ ${uye} kullanıcısına **${miktar.toLocaleString('tr-TR')} XRX Coin** verildi.`
    });
});
client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'gunluk') return;

    if (!await rolKontrol(interaction, '1574079359055040674')) return;

    const data = getUserData(interaction.user.id);
    const bekleme = 24 * 60 * 60 * 1000;
    const kalan = bekleme - (Date.now() - data.lastDaily);

    if (kalan > 0) {
        const saat = Math.floor(kalan / 3600000);
        const dakika = Math.floor((kalan % 3600000) / 60000);

        return interaction.reply({
            content: `⏳ Günlük ödülünü tekrar almak için **${saat} saat ${dakika} dakika** beklemelisin.`,
            ephemeral: true
        });
    }

    data.balance += 1000;
    data.lastDaily = Date.now();
    saveEconomy();

    await interaction.reply({
        content: '🎁 Günlük ödülün: **1.000 XRX Coin**!'
    });
});
client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'bakiye') return;

    if (!await rolKontrol(interaction, '1574079359055040674')) return;

    const data = getUserData(interaction.user.id);

    await interaction.reply({
        content: `💰 **XRX Coin Bakiyen:** ${data.balance.toLocaleString('tr-TR')} Coin`
    });
});
client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'mesajlar') return;

  const counts = messageCounts[interaction.guildId] || {};

  const top = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  const embed = new EmbedBuilder()
    .setColor(0x8B5CF6)
    .setTitle('🏆 XRX | En Çok Mesaj Atanlar')
    .setDescription(
      top.length
        ? top.map(([id, count], index) =>
            `**${index + 1}.** <@${id}> — **${count}** mesaj`
          ).join('\n')
        : 'Henüz mesaj kaydı yok. Mesajlar geldikçe sıralama oluşacak.'
    )
    .setFooter({ text: 'XRX • Mesaj sıralaması' });

  await interaction.reply({ embeds: [embed] });
});
client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'guvenlik') return;
  if (!await rolKontrol(interaction, '1502581042140155985')) return;

  const member = interaction.options.getUser('uye');
  const guildMember = await interaction.guild.members.fetch(member.id);

  const hesapTarihi = Math.floor(member.createdTimestamp / 1000);
  const katilmaTarihi = Math.floor(guildMember.joinedTimestamp / 1000);
  const hesapYasi = Math.floor(
    (Date.now() - member.createdTimestamp) / 86400000
  );

  const embed = new EmbedBuilder()
    .setColor(0x8B5CF6)
    .setTitle('🛡️ XRX | Güvenlik Raporu')
    .setThumbnail(member.displayAvatarURL())
    .addFields(
      { name: '👤 Üye', value: `${member}`, inline: false },
      { name: '📅 Hesap oluşturulma', value: `<t:${hesapTarihi}:F>`, inline: false },
      { name: '📥 Sunucuya katılma', value: `<t:${katilmaTarihi}:F>`, inline: false },
      { name: '⏳ Hesap yaşı', value: `${hesapYasi} gün`, inline: true },
      {
        name: '🔎 Kontrol',
        value: hesapYasi < 7
          ? '⚠️ Çok yeni hesap — dikkatli inceleyin.'
          : hesapYasi < 30
            ? '🟡 Yeni hesap — ek kontrol önerilir.'
            : '✅ Hesap 30 günden eski.',
        inline: true
      }
    )
    .setFooter({ text: 'XRX • Otomatik güvenlik kontrolü' });

  await interaction.reply({ embeds: [embed], ephemeral: true });
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'etkinlik') return;
  if (!await rolKontrol(interaction, '1502581042140155985')) return;

  const ad = interaction.options.getString('ad');
  const odul = interaction.options.getString('odul');
  const sure = interaction.options.getInteger('sure');

  const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

  const embed = new EmbedBuilder()
    .setColor(0x8B5CF6)
    .setTitle(`🎉 ${ad}`)
    .setDescription(
      `**XRX ETKİNLİĞİ**\n\n` +
      `🏆 **Ödül:** ${odul}\n\n` +
      `Katılmak için aşağıdaki butona bas!`
    )
    .addFields({
      name: '👥 Katılımcılar',
      value: 'Henüz katılımcı yok.'
    })
    .setFooter({ text: 'XRX SYSTEM • Etkinlik' });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('xrx_etkinlik_katil')
      .setLabel('Katıl')
      .setEmoji('🎉')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('xrx_etkinlik_ayril')
      .setLabel('Ayrıl')
      .setEmoji('🚪')
      .setStyle(ButtonStyle.Secondary)
  );
const bitisZamani = Date.now() + sure * 60 * 1000;
  await interaction.reply({
    embeds: [embed],
    components: [row]
  });
  
  const etkinlikMesaji = await interaction.fetchReply();
  console.log('XRX GERİ SAYIM BAŞLADI:', etkinlikMesaji.id, 'Süre:', sure);

  const zamanlayici = setInterval(async () => {
    try {
      const kalan = bitisZamani - Date.now();
      const mesaj = await interaction.channel.messages.fetch(etkinlikMesaji.id);
      const guncelEmbed = EmbedBuilder.from(mesaj.embeds[0]);

      if (kalan <= 0) {
        clearInterval(zamanlayici);

        const katilimcilar =
          etkinlikKatilimcilari.get(etkinlikMesaji.id) || new Set();

        const liste = [...katilimcilar];
        const kazanan = liste.length
          ? liste[Math.floor(Math.random() * liste.length)]
          : null;

        guncelEmbed
          .setColor(0x22C55E)
          .setDescription(
            `**XRX ETKİNLİĞİ BİTTİ!**\n\n` +
            `🏆 **Ödül:** ${odul}\n` +
            (kazanan
              ? `🎉 **Kazanan:** <@${kazanan}>`
              : 'Katılımcı olmadığı için kazanan belirlenemedi.')
          );

        const kapaliSatir = new ActionRowBuilder().addComponents(
          ...row.components.map(button =>
            ButtonBuilder.from(button).setDisabled(true)
          )
        );

        await mesaj.edit({
          embeds: [guncelEmbed],
          components: [kapaliSatir]
        });

        return;
      }

      const saniye = Math.floor(kalan / 1000);
      const dakika = Math.floor(saniye / 60);
      const kalanSaniye = saniye % 60;

      guncelEmbed.setDescription(
        `**XRX ETKİNLİĞİ**\n\n` +
        `🏆 **Ödül:** ${odul}\n` +
        `🕒 **Bitiş:** <t:${Math.floor(bitisZamani / 1000)}:F>\n` +
        `⏳ **Kalan:** ${dakika} dakika ${kalanSaniye} saniye\n\n` +
        `Katılmak için aşağıdaki butona bas!`
      );

      await mesaj.edit({ embeds: [guncelEmbed] });
    } catch (error) {
      clearInterval(zamanlayici);
      console.error('Etkinlik zamanlayıcı hatası:', error);
    }
  }, 10000);

});

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'etkinlikbitir') return;

    if (!await rolKontrol(interaction, '1502581042140155985')) return;

    const kazananId = interaction.options.getString('kazanan');

    if (!kazananId) {
        return interaction.reply({
            content: '❌ Kazanan seçilmedi.',
            ephemeral: true
        });
    }

    await interaction.reply({
        content: `🏆 **XRX ETKİNLİĞİ BİTTİ!**\nKazanan: <@${kazananId}>\nTebrikler! 🎉`
    });
});


const etkinlikKatilimcilari = new Map();

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isButton()) return;

  const id = interaction.message.id;
  const kullaniciId = interaction.user.id;

  if (
    interaction.customId !== 'xrx_etkinlik_katil' &&
    interaction.customId !== 'xrx_etkinlik_ayril'
  ) return;

  if (!etkinlikKatilimcilari.has(id)) {
    etkinlikKatilimcilari.set(id, new Set());
  }

  const katilimcilar = etkinlikKatilimcilari.get(id);

  if (interaction.customId === 'xrx_etkinlik_katil') {
    if (katilimcilar.has(kullaniciId)) {
      await interaction.reply({
        content: 'Zaten etkinliğe katılmışsın!',
        ephemeral: true
      });
      return;
    }

    katilimcilar.add(kullaniciId);
  } else {
    if (!katilimcilar.has(kullaniciId)) {
      await interaction.reply({
        content: 'Zaten katılımcı listesinde değilsin!',
        ephemeral: true
      });
      return;
    }

    katilimcilar.delete(kullaniciId);
  }

  const embed = EmbedBuilder.from(interaction.message.embeds[0]);

  embed.setFields({
    name: '👥 Katılımcılar (' + katilimcilar.size + ')',
    value: katilimcilar.size
      ? [...katilimcilar].map((id, i) => `${i + 1}. <@${id}>`).join('\n')
      : 'Henüz katılımcı yok.'
  });

  await interaction.update({ embeds: [embed] });
});



client.on(Events.InteractionCreate, async interaction => {
  try {
    // Ticket panelini gönder
    if (
      interaction.isChatInputCommand() &&
      interaction.commandName === 'ticketpanel'
    ) {
      if (!await rolKontrol(interaction, '1502581042140155985')) return;
      const embed = new EmbedBuilder()
        .setColor(0x8B5CF6)
        .setTitle('🎫 XRX | Destek Merkezi')
        .setDescription(
          'Desteğe mi ihtiyacın var?\n\n' +
          'Aşağıdaki menüden bir kategori seçerek destek talebi oluşturabilirsin.'
        )
        .setFooter({ text: 'XRX SYSTEM • Destek' });

      await interaction.channel.send({
        embeds: [embed],
        components: [ticketMenu]
      });

      await interaction.reply({
        content: '✅ Ticket paneli gönderildi!',
        ephemeral: true
      });
      return;
    }

    // Kategori seçilince özel kanal aç
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === 'xrx_ticket_select'
    ) {
      const selected = ticketCategories.find(
        category => category.value === interaction.values[0]
      );

      if (!selected || !interaction.guild) {
        await interaction.reply({
          content: '❌ Kategori bulunamadı.',
          ephemeral: true
        });
        return;
      }

      const channelName =
        `ticket-${selected.value}-${interaction.user.username}`
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, '')
          .slice(0, 90);

      const ticketChannel = await interaction.guild.channels.create({
  name: channelName || `ticket-${selected.value}`,
  type: ChannelType.GuildText,
  parent: "1510938621136605296",
  permissionOverwrites: [
  {
    id: interaction.guild.id,
    deny: [PermissionFlagsBits.ViewChannel]
  },
  ...(selected.value === 'yetkili'
    ? [
        {
          id: '1502575396066033674',
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory
          ]
        }
      ]
    : [
        {
          id: '1563238275848732712',
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory
          ]
        },
        {
          id: '1502581042140155985',
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory
          ]
        },
        {
          id: '1502575696256696512',
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory
          ]
        }
      ]),
  {
    id: interaction.user.id,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory
    ]
  },
  {
    id: client.user.id,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory,
      PermissionFlagsBits.ManageChannels
    ]
  }
]
      });

      const closeButton = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('xrx_ticket_close')
            .setLabel('Ticket Kapat')
            .setEmoji('🔒')
            .setStyle(ButtonStyle.Danger)
        );

      await ticketChannel.send({
        content:
          `Merhaba ${interaction.user}!\n` +
          `**Kategori:** ${selected.emoji} ${selected.label}\n\n` +
          'Sorununu burada açıklayabilirsin. Bir yetkili seninle ilgilenecek.',
        components: [closeButton]
      });

      await interaction.reply({
        content: `✅ Ticket kanalın oluşturuldu: ${ticketChannel}`,
        ephemeral: true
      });
      return;
    }

    
    // Ticket kapatma butonu
    if (
      interaction.isButton() &&
      interaction.customId === 'xrx_ticket_close'
    ) {
      const channel = interaction.channel;
      const isAdmin = interaction.memberPermissions?.has(
        PermissionFlagsBits.ManageChannels
      );

      if (!isAdmin) {
        const isTicketOwner =
          channel.permissionOverwrites.cache.has(interaction.user.id);
          if (!isTicketOwner) {
  await interaction.reply({
    content: '❌ Bu ticketı kapatma yetkin yok.',
    ephemeral: true
  });
  return;
}

await channel.permissionOverwrites.edit(interaction.user.id, {
  ViewChannel: false,
  SendMessages: false
});

await interaction.reply({
  content: '🔒 Ticket senin için kapatıldı. Yetkililer incelemeye devam edebilir.',
  ephemeral: true
});
return;

        if (!isTicketOwner) {
          await interaction.reply({
            content: '❌ Bu ticketı kapatma yetkin yok.',
            ephemeral: true
          });
          return;
        }

        await channel.permissionOverwrites.edit(interaction.user.id, {
          ViewChannel: false,
          SendMessages: false
        });

        await interaction.reply({
          content: '🔒 Ticket senin için kapatıldı. Yetkililer incelemeye devam edebilir.',
          ephemeral: true
        });
        return;
      }

      await interaction.reply({
        content: '🔒 Ticket kapatılıyor...'
      });

      setTimeout(() => {
        channel.delete().catch(console.error);
      }, 5000);
      return;
    }

  } catch (error) {
    console.error('Ticket hatası:', error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: '❌ Bir hata oluştu. Bot konsolunu kontrol edin.',
        ephemeral: true
      }).catch(() => {});
    }
  }
});

  

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'musicpanel') return;
    if (!await rolKontrol(interaction, '1502581042140155985')) return;

    const {
        ActionRowBuilder,
        ButtonBuilder,
        ButtonStyle
    } = require('discord.js');
    const { createAudioResource: createResource } = require('@discordjs/voice');
const play = require('play-dl');
        const embed = new EmbedBuilder()
        .setColor(0x8B5CF6)
        .setTitle('🎵 XRX MUSIC SYSTEM')
        .setDescription(
            '**XRX Müzik Paneline Hoş Geldin!**\n\n' +
            '🎧 Aşağıdaki butonlarla müziği kontrol edebilirsin.\n\n' +
            '**Radyo Kanalları**\n' +
            '🇹🇷 Türkçe Rap\n' +
            '🎤 Türkçe Pop\n' +
            '🌍 Yabancı Rap\n\n' +
            '**Müzik Kontrolleri**\n' +
            '➕ Şarkı ekle\n' +
            '⏸️ Duraklat\n' +
            '⏭️ Geç\n' +
            '📜 Sıra'
        )
        .setFooter({ text: 'XRX SYSTEM • MUSIC' });

    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('xrx_music_trrap')
            .setLabel('Türkçe Rap')
            .setEmoji('🇹🇷')
            .setStyle(ButtonStyle.Primary),

        new ButtonBuilder()
            .setCustomId('xrx_music_trpop')
            .setLabel('Türkçe Pop')
            .setEmoji('🎤')
            .setStyle(ButtonStyle.Primary),

        new ButtonBuilder()
            .setCustomId('xrx_music_foreign')
            .setLabel('Yabancı Rap')
            .setEmoji('🌍')
            .setStyle(ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('xrx_music_add')
            .setLabel('Şarkı Ekle')
            .setEmoji('➕')
            .setStyle(ButtonStyle.Success),

        new ButtonBuilder()
            .setCustomId('xrx_music_pause')
            .setLabel('Duraklat')
            .setEmoji('⏸️')
            .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
            .setCustomId('xrx_music_skip')
            .setLabel('Geç')
            .setEmoji('⏭️')
            .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
            .setCustomId('xrx_music_queue')
            .setLabel('Sıra')
            .setEmoji('📜')
            .setStyle(ButtonStyle.Secondary)
    );

    await interaction.reply({
        embeds: [embed],
        components: [row1, row2]
    });
});
client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isButton()) return;
    if (interaction.customId.startsWith('xrx_music_')) {
    await interaction.reply({
        content: '🎵 Müzik sistemi geçici olarak kapalı.',
        ephemeral: true
    });
    return;
}

    const station = MUSIC_STATIONS[interaction.customId];
    if (!station) return;

    try {
        await interaction.deferReply({ ephemeral: true });

        const voiceChannel = await interaction.guild.channels.fetch('1565642176564695140');

       
        await entersState(musicConnection, VoiceConnectionStatus.Ready, 20000);

        if (!musicPlayer) {
            musicPlayer = createAudioPlayer();
        }

        musicConnection.subscribe(musicPlayer);
        const { spawn } = require('child_process');

const ffmpeg = spawn(ffmpegPath, [
    '-reconnect', '1',
    '-reconnect_streamed', '1',
    '-reconnect_delay_max', '5',
    '-i', station.url,
    '-analyzeduration', '0',
    '-loglevel', '0',
    '-f', 's16le',
    '-ar', '48000',
    '-ac', '2',
    'pipe:1'
]);

const resource = createAudioResource(ffmpeg.stdout, {
    inputType: 'raw'
});

musicPlayer.play(resource);

        await interaction.editReply(`🎵 ${station.name} yayını başlatıldı!`);
return;

    } catch (error) {
        console.error('Müzik bağlantı hatası:', error);

        await interaction.editReply('❌ Ses kanalına bağlanamadım. Terminali kontrol et.');
    }
});

const APP_CHANNEL_ID = '1566391536218804244';
const APP_OWNER_ROLE_ID = '1502575396066033674';
// XRX WARN SİSTEMİ
const WARN_YETKILILERI = [
    '1502581042140155985',
    '1502575696256696512',
    '1502576029795876965',
    '1502725826477690980'
];

const WARN_1_ROL_ID = '1579523576036597852';
const WARN_2_ROL_ID = '1579523813287399504';
const WARN_KANAL_ID = '1579522810319995020';

const WARN_DOSYA = path.join(__dirname, 'warnlar.json');

let warnlar = {};

if (fs.existsSync(WARN_DOSYA)) {
    warnlar = JSON.parse(fs.readFileSync(WARN_DOSYA, 'utf8'));
}

function saveWarnlar() {
    fs.writeFileSync(WARN_DOSYA, JSON.stringify(warnlar, null, 2));
}


// XRX Özel Rol Başvuru Sistemi
const xrxOyunRolleri = [
    { ad: 'VALORANT', rol: '1551597196061704274', dosya: '01_VALORANT.png' },
    { ad: 'PUBG', rol: '1551597344829603954', dosya: '02_PUBG.png' },
    { ad: 'GTA V', rol: '1551597432268267611', dosya: '03_GTA_V.png' },
    { ad: 'CS2', rol: '1551597469836513360', dosya: '04_CS2.png' },
    { ad: 'RUST', rol: '1551597522508578999', dosya: '05_RUST.png' },
    { ad: 'EA SPORTS FC', rol: '1551649744621670401', dosya: '06_EA_SPORTS_FC.png' },
    { ad: 'FORTNITE', rol: '1551648431380897892', dosya: '07_FORTNITE.png' },
    { ad: 'AMONG US', rol: '1551648765109342302', dosya: '08_AMONG_US.png' }
];
client.on(Events.InteractionCreate, async interaction => {
  try {
    // XRX OYUN ROL PANELİ
if (interaction.isChatInputCommand() && interaction.commandName === 'oyunrolpanel') {
    if (!interaction.guild) return;

    const kanal = interaction.guild.channels.cache.get('1551598453916967057');
    if (!kanal) return interaction.reply({ content: 'Oyun rol kanalı bulunamadı!', ephemeral: true });

    await interaction.reply({ content: 'Oyun rol paneli gönderiliyor...', ephemeral: true });

    for (const oyun of xrxOyunRolleri) {
        const dosyaYolu = path.join(__dirname, 'oyun_gorselleri', oyun.dosya);

        if (!fs.existsSync(dosyaYolu)) {
            console.log('Görsel bulunamadı:', dosyaYolu);
            continue;
        }

        const satir = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`xrx_game_role:${oyun.rol}`)
                .setLabel(oyun.ad)
                .setStyle(ButtonStyle.Primary)
        );

        await kanal.send({
            files: [dosyaYolu],
            components: [satir]
        });
    }
}

// OYUN ROL BUTONLARI
if (interaction.isButton() && interaction.customId.startsWith('xrx_game_role:')) {
    const rolId = interaction.customId.split(':')[1];
    const rol = interaction.guild.roles.cache.get(rolId);

    if (!rol) {
        return interaction.reply({ content: 'Bu rol bulunamadı!', ephemeral: true });
    }

    const uye = interaction.member;

    if (uye.roles.cache.has(rolId)) {
        await uye.roles.remove(rolId);
        return interaction.reply({ content: `❌ ${rol.name} rolü kaldırıldı.`, ephemeral: true });
    }

    await uye.roles.add(rolId);
    return interaction.reply({ content: `✅ ${rol.name} rolü verildi.`, ephemeral: true });
}
    // Başvuru paneli komutu
    if (
      interaction.isChatInputCommand() &&
      interaction.commandName === 'başvurupanel'
    ) {
      const member = await interaction.guild.members.fetch(interaction.user.id);

      if (!member.roles.cache.has(APP_OWNER_ROLE_ID)) {
        return interaction.reply({
          content: '❌ Bu komutu yalnızca Owner kullanabilir.',
          ephemeral: true
        });
      }

      const embed = new EmbedBuilder()
        .setColor(0x8B5CF6)
        .setTitle('XRX | Özel Rol Başvuruları')
        .setDescription(
          'Özel rol sahibi olmak istiyorsan aşağıdaki butona basarak başvurunu gönderebilirsin.\n\n' +
          '🌟 **Başvurulabilecek roller:** Legend – Senior Manager\n' +
          
          '📌 Başvurular yönetim ekibi tarafından incelenecektir.'
        )
        .setFooter({ text: 'XRX SYSTEM • Başvuru Sistemi' });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('xrx_app_start')
          .setLabel('Başvur')
          .setEmoji('🌟')
          .setStyle(ButtonStyle.Primary)
      );

      await interaction.channel.send({
        embeds: [embed],
        components: [row]
      });

      return interaction.reply({
  content: '✅ Başvuru paneli gönderildi!',
  ephemeral: true
});
    }

    // Başvuru formunu aç
    if (
      interaction.isButton() &&
      interaction.customId === 'xrx_app_start'
    ) {
      const {
        ModalBuilder,
        TextInputBuilder,
        TextInputStyle
      } = require('discord.js');

      const modal = new ModalBuilder()
        .setCustomId('xrx_app_modal')
        .setTitle('XRX Özel Rol Başvurusu');

      const questions = [
        ['app_role', 'Hangi özel rolü istiyorsun?', true],
        ['app_reason', 'Bu rolü neden istiyorsun?', true],
        ['app_deserve', 'Bu rolü neden hak ettiğini düşünüyorsun?', true],
        ['app_activity', 'Ne sıklıkla yazıyorsun?', true],
        ['app_extra', 'Eklemek istediğin bir şey var mı?', false]
      ];

      modal.addComponents(
        ...questions.map(([id, label, required]) =>
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId(id)
              .setLabel(label)
              .setStyle(TextInputStyle.Paragraph)
              .setRequired(required)
              .setMaxLength(500)
          )
        )
      );

      return interaction.showModal(modal);
    }

    // Başvuruyu gönder
    if (
      interaction.isModalSubmit() &&
      interaction.customId === 'xrx_app_modal'
    ) {
      const channel = await interaction.guild.channels.fetch(APP_CHANNEL_ID);

      if (!channel || !channel.isTextBased()) {
        return interaction.reply({
          content: '❌ Başvuru kanalı bulunamadı.',
          ephemeral: true
        });
      }

      const cevaplar = [
        ['İstenen Rol', 'app_role'],
        ['Başvuru Nedeni', 'app_reason'],
        ['Neden Hak Ediyorsun?', 'app_deserve'],
        ['Aktiflik', 'app_activity'],
        ['Ek Bilgi', 'app_extra']
      ];

      const embed = new EmbedBuilder()
        .setColor(0x8B5CF6)
        .setTitle('🌟 XRX | Yeni Özel Rol Başvurusu')
        .setDescription(`**Başvuran:** ${interaction.user} (\`${interaction.user.id}\`)`)
        .addFields(
          ...cevaplar.map(([label, id]) => ({
            name: label,
            value: interaction.fields.getTextInputValue(id) || 'Belirtilmedi',
            inline: false
          })),
          { name: 'Durum', value: '🟡 İnceleme bekliyor' }
        )
        .setThumbnail(interaction.user.displayAvatarURL())
        .setFooter({ text: 'XRX SYSTEM • Başvuru Sistemi' })
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`xrx_app_approve_${interaction.user.id}`)
          .setLabel('Onayla')
          .setEmoji('✅')
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`xrx_app_reject_${interaction.user.id}`)
          .setLabel('Reddet')
          .setEmoji('❌')
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(`xrx_app_review_${interaction.user.id}`)
          .setLabel('İnceleniyor')
          .setEmoji('🔎')
          .setStyle(ButtonStyle.Secondary)
      );

      await channel.send({
        embeds: [embed],
        components: [row]
      });

      return interaction.reply({
        content: '✅ Başvurun başarıyla gönderildi!',
        ephemeral: true
      });
    }

    // Owner başvuru işlemleri
    if (
      interaction.isButton() &&
      interaction.customId.startsWith('xrx_app_') &&
      interaction.customId !== 'xrx_app_start'
    ) {
      const member = await interaction.guild.members.fetch(interaction.user.id);

      if (!member.roles.cache.has(APP_OWNER_ROLE_ID)) {
        return interaction.reply({
          content: '❌ Bu işlemi yalnızca Owner yetkilileri yapabilir.',
          ephemeral: true
        });
      }

      const parts = interaction.customId.split('_');
      const action = parts[2];
      const applicantId = parts[3];

      const applicant = await client.users.fetch(applicantId).catch(() => null);

      if (!applicant) {
        return interaction.reply({
          content: '❌ Başvuru sahibi bulunamadı.',
          ephemeral: true
        });
      }

      const embed = EmbedBuilder.from(interaction.message.embeds[0]);
      const fields = embed.data.fields || [];

      let status;
      let dm;

      if (action === 'approve') {
        status = '✅ Başvuru onaylandı';
        dm = '🎉 Başvurun kabul edildi! Rolünü teslim almak için bir Owner ile iletişime geç.';
      } else if (action === 'reject') {
        status = '❌ Başvurun reddedildi.';
        dm = '❌ XRX özel rol başvurun maalesef reddedildi.';
      } else if (action === 'review') {
        status = '🔎 Başvurun inceleniyor';
        dm = '🔎 XRX özel rol başvurun inceleniyor. Sonuçlandığında sana tekrar mesaj gönderilecek.';
      } else {
        return;
      }

      embed.setFields(
        ...fields.filter(field => field.name !== 'Durum'),
        { name: 'Durum', value: status },
        { name: 'İşlemi Yapan', value: `${interaction.user}` }
      );

      const disabledRow = new ActionRowBuilder().addComponents(
        ...interaction.message.components[0].components.map(button => {
          const isReviewButton = button.customId.startsWith('xrx_app_review_');
          const disableAll = action === 'approve' || action === 'reject';

          return ButtonBuilder.from(button).setDisabled(
            disableAll || (action === 'review' && isReviewButton)
          );
        })
      );

      await interaction.update({
        embeds: [embed],
        components: [disabledRow]
      });

      await applicant.send(dm).catch(() => null);
    }
  } catch (error) {
    console.error('XRX Başvuru Sistemi Hatası:', error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: '❌ Bir hata oluştu. Bot konsolunu kontrol edin.',
        ephemeral: true
      }).catch(() => {});
    }
  }
});
client.once('ready', () => {
    console.log('XRX DND aktif!');
    client.user.setPresence({
        status: 'dnd'
    });
});
// ================================

// ================================
// XRX BLACKJACK SYSTEM
// ================================

const blackjackGames = new Map();

const bjSuits = ['S', 'H', 'D', 'C'];
const bjRanks = [
    { name: 'A', value: 11, code: 'A' },
    { name: '2', value: 2, code: '2' },
    { name: '3', value: 3, code: '3' },
    { name: '4', value: 4, code: '4' },
    { name: '5', value: 5, code: '5' },
    { name: '6', value: 6, code: '6' },
    { name: '7', value: 7, code: '7' },
    { name: '8', value: 8, code: '8' },
    { name: '9', value: 9, code: '9' },
    { name: '10', value: 10, code: '0' },
    { name: 'J', value: 10, code: 'J' },
    { name: 'Q', value: 10, code: 'Q' },
    { name: 'K', value: 10, code: 'K' }
];

function bjCreateDeck() {
    const deck = [];

    for (const suit of bjSuits) {
        for (const rank of bjRanks) {
            deck.push({
                name: rank.name,
                value: rank.value,
                code: rank.code + suit,
                suit
            });
        }
    }

    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    return deck;
}

function bjDraw(game) {
    return game.deck.pop();
}

function bjTotal(cards) {
    let total = cards.reduce((sum, card) => sum + card.value, 0);
    let aces = cards.filter(card => card.name === 'A').length;

    while (total > 21 && aces > 0) {
        total -= 10;
        aces--;
    }

    return total;
}

function bjButtons(disabled = false) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('xrx_bj_hit')
            .setLabel('Kart Çek')
            .setEmoji('🃏')
            .setStyle(ButtonStyle.Success)
            .setDisabled(disabled),

        new ButtonBuilder()
            .setCustomId('xrx_bj_stand')
            .setLabel('Dur')
            .setEmoji('🛑')
            .setStyle(ButtonStyle.Danger)
            .setDisabled(disabled)
    );
}

function bjGetCardFile(card) {
    const candidates = card.name === '10'
        ? [`0${card.suit}.png`, `10${card.suit}.png`]
        : [`${card.code}.png`];

    return candidates.find(file =>
        fs.existsSync(path.join(__dirname, 'cards', file))
    );
}

const bjImageCache = new Map();

async function bjGetCachedCardImage(fileName) {
    if (!bjImageCache.has(fileName)) {
        const filePath = path.join(__dirname, 'cards', fileName);
        const image = await Jimp.read(filePath);
        image.resize(100, 145);
        bjImageCache.set(fileName, image);
    }

    return bjImageCache.get(fileName).clone();
}


async function bjBuildMessage(game, finished = false, result = '') {
    const dealerShown = finished
        ? game.dealerCards
        : [game.dealerCards[0], null];

    const kazanc = Math.floor(game.bet * 2);
    const userData = getUserData(game.userId);

    const embed = new EmbedBuilder()
        .setColor(0x8B5CF6)
        .setTitle('🃏 XRX BLACKJACK')
        .setDescription(
            `👤 **Oyuncu:** <@${game.userId}>\n` +
            `🎟️ **Bahis:** ${game.bet.toLocaleString('tr-TR')} Coin\n` +
            `🏆 **2x Kazanç:** ${kazanc.toLocaleString('tr-TR')} Coin\n` +
            `💰 **Güncel Bakiye:** ${userData.balance.toLocaleString('tr-TR')} Coin\n\n` +
            `**SENİN KARTLARIN:** ${bjTotal(game.playerCards)}\n` +
            `**XRX DEALER:** ${finished ? bjTotal(game.dealerCards) : 'Gizli'}\n\n` +
            (result || '🟢 Kart çekebilir veya durabilirsin.')
        )
        .setFooter({ text: 'XRX SYSTEM • BLACKJACK' });

    const cardViews = [...game.playerCards, ...dealerShown];
    const cardWidth = 100;
    const cardHeight = 145;
    const gap = 10;
    const images = [];

    for (const card of cardViews) {
        const fileName = card ? bjGetCardFile(card) : 'back.png';
        const filePath = path.join(__dirname, 'cards', fileName);

        if (!fs.existsSync(filePath)) continue;

        const image = await bjGetCachedCardImage(fileName);
images.push(image);
    }

    const canvasWidth =
        images.length * cardWidth + Math.max(0, images.length - 1) * gap;

    const canvas = new Jimp(canvasWidth, cardHeight, 0x00000000);

    images.forEach((image, index) => {
        canvas.composite(image, index * (cardWidth + gap), 0);
    });

    const combined = await canvas.getBufferAsync(Jimp.MIME_PNG);

    return {
        embeds: [embed.setImage('attachment://blackjack-kartlar.png')],
        files: [{
            attachment: combined,
            name: 'blackjack-kartlar.png'
        }]
    };
}

async function bjResolveGame(interaction, game, alreadyDeferred = false) {
    if (!alreadyDeferred) {
        await interaction.deferUpdate();
    }

    while (bjTotal(game.dealerCards) < 17 && game.deck.length > 0) {
        game.dealerCards.push(bjDraw(game));
    }

    const playerTotal = bjTotal(game.playerCards);
    const dealerTotal = bjTotal(game.dealerCards);
    const userData = getUserData(game.userId);
    const kazanc = Math.floor(game.bet * 2);

    let result = '';

    if (playerTotal > 21) {
        result = `❌ **KAYBETTİN!** 21 sınırını aştın. (**-${game.bet.toLocaleString('tr-TR')} Coin**)`;
    } else if (dealerTotal > 21 || playerTotal > dealerTotal) {
        userData.balance += kazanc;
        saveEconomy();
        result = `🏆 **KAZANDIN!** **+${kazanc.toLocaleString('tr-TR')} Coin** eklendi!`;
    } else if (playerTotal === dealerTotal) {
        userData.balance += game.bet;
        saveEconomy();
        result = `🤝 **BERABERE!** Bahsin olan **${game.bet.toLocaleString('tr-TR')} Coin** iade edildi.`;
    } else {
        result = `❌ **KAYBETTİN!** Dealer kazandı. (**-${game.bet.toLocaleString('tr-TR')} Coin**)`;
    }

    blackjackGames.delete(game.userId);

    const message = await bjBuildMessage(game, true, result);

    return interaction.editReply({
        ...message,
        components: [bjButtons(true)]
    });
}

client.on(Events.InteractionCreate, async interaction => {
    if (
        interaction.isChatInputCommand() &&
        interaction.commandName === 'blackjack'
    ) {
        const userId = interaction.user.id;
        const bet = interaction.options.getInteger('bahis');

        if (bet < 1 || bet > 10000) {
            return interaction.reply({
                content: '❌ Miktar 1 ile 10.000 arasında olmalı.',
                ephemeral: true
            });
        }

        if (blackjackGames.has(userId)) {
            return interaction.reply({
                content: '❌ Zaten devam eden bir Blackjack oyunun var.',
                ephemeral: true
            });
        }

        const userData = getUserData(userId);
        if (userData.balance < bet) {
            return interaction.reply({
                content: `❌ Yeterli XRX Coin bakiyen yok! Mevcut bakiyen: **${userData.balance.toLocaleString('tr-TR')} Coin**.`,
                ephemeral: true
            });
        }

        const cardsFolder = path.join(__dirname, 'cards');
        if (
            !fs.existsSync(cardsFolder) ||
            !fs.existsSync(path.join(cardsFolder, 'back.png'))
        ) {
            return interaction.reply({
                content: '❌ Kart görselleri bulunamadı. cards klasörünü kontrol et.',
                ephemeral: true
            });
        }

        userData.balance -= bet;
        saveEconomy();

        const game = {
            userId,
            bet,
            deck: bjCreateDeck(),
            playerCards: [],
            dealerCards: []
        };

        game.playerCards.push(bjDraw(game), bjDraw(game));
        game.dealerCards.push(bjDraw(game), bjDraw(game));

        blackjackGames.set(userId, game);

        try {
            await interaction.deferReply();

            const message = await bjBuildMessage(game);

            const reply = await interaction.editReply({
                ...message,
                components: [bjButtons()]
            });

            game.messageId = reply.id;
        } catch (error) {
            userData.balance += bet;
            saveEconomy();
            blackjackGames.delete(userId);
            console.error('Blackjack başlatma hatası:', error);
        }
        return;
    }

    if (!interaction.isButton()) return;

    if (!['xrx_bj_hit', 'xrx_bj_stand'].includes(interaction.customId)) {
        return;
    }

    const game = blackjackGames.get(interaction.user.id);

    if (!game) {
        return interaction.reply({
            content: '❌ Devam eden bir oyunun yok.',
            ephemeral: true
        });
    }

    if (game.messageId !== interaction.message.id) {
        return interaction.reply({
            content: '❌ Bu oyun başka bir oyuncuya ait.',
            ephemeral: true
        });
    }

    if (interaction.customId === 'xrx_bj_hit') {
        await interaction.deferUpdate();

        if (game.deck.length === 0) {
            return bjResolveGame(interaction, game, true);
        }

        game.playerCards.push(bjDraw(game));

        if (bjTotal(game.playerCards) >= 21) {
            return bjResolveGame(interaction, game, true);
        }

        const message = await bjBuildMessage(game);

        return interaction.editReply({
            ...message,
            components: [bjButtons()]
        });
    }

    if (interaction.customId === 'xrx_bj_stand') {
        return bjResolveGame(interaction, game, false);
    }
});
 // XRX TAŞ KAĞIT MAKAS
const tkmStats = new Map();

client.on(Events.InteractionCreate, async interaction => {
    if (interaction.isChatInputCommand()) {
        if (interaction.commandName !== 'tas-kagit-makas') return;

        const userId = interaction.user.id;
        const stats = tkmStats.get(userId) || {
            win: 0, lose: 0, draw: 0
        };
        tkmStats.set(userId, stats);

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('xrx_tas')
                .setLabel('🪨 Taş')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('xrx_kagit')
                .setLabel('📄 Kağıt')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('xrx_makas')
                .setLabel('✂️ Makas')
                .setStyle(ButtonStyle.Primary)
        );

        await interaction.reply({
            embeds: [{
                color: 0x8B5CF6,
                title: '🎮 XRX ARENA',
                description:
                    '## ⚔️ TAŞ KAĞIT MAKAS\n' +
                    'Rakibini yenmek için seçimini yap!\n\n' +
                    '🪨 **Taş**  •  📄 **Kağıt**  •  ✂️ **Makas**\n\n' +
                    '⏳ Seçim süresi: **8 saniye**',
                footer: { text: 'XRX GAMING SYSTEM • GAME #001' }
            }],
            components: [row]
        });

        const collector = interaction.channel.createMessageComponentCollector({
            filter: i =>
                i.user.id === userId &&
                i.message.interaction?.id === interaction.id,
            time: 8000,
            max: 1
        });

        collector.on('collect', async i => {
            const secimler = ['tas', 'kagit', 'makas'];
            const isimler = ['🪨 Taş', '📄 Kağıt', '✂️ Makas'];

            const oyuncu = secimler.indexOf(i.customId.replace('xrx_', ''));
            const bot = Math.floor(Math.random() * 3);

            let sonuc;
            let renk;

            if (oyuncu === bot) {
                sonuc = '🤝 BERABERE!';
                renk = 0xA78BFA;
                stats.draw++;
            } else if ((oyuncu - bot + 3) % 3 === 1) {
                sonuc = '🏆 KAZANDIN!';
                renk = 0x22C55E;
                stats.win++;
            } else {
                sonuc = '❌ KAYBETTİN!';
                renk = 0xEF4444;
                stats.lose++;
            }

            tkmStats.set(userId, stats);

            const tekrar = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('xrx_tkm_again')
                    .setLabel('🔄 Tekrar Oyna')
                    .setStyle(ButtonStyle.Success)
            );

            await i.update({
                embeds: [{
                    color: renk,
                    title: '⚔️ XRX DÜELLO SONUCU',
                    fields: [
                        {
                            name: '👤 SEN',
                            value: isimler[oyuncu],
                            inline: true
                        },
                        {
                            name: '🤖 XRX BOT',
                            value: isimler[bot],
                            inline: true
                        },
                        {
                            name: '🏁 SONUÇ',
                            value: `## ${sonuc}`,
                            inline: false
                        },
                        {
                            name: '📊 İSTATİSTİKLERİN',
                            value:
                                `🏆 Galibiyet: **${stats.win}**\n` +
                                `❌ Mağlubiyet: **${stats.lose}**\n` +
                                `🤝 Beraberlik: **${stats.draw}**`,
                            inline: false
                        }
                    ],
                    footer: { text: 'XRX GAMING SYSTEM • PLAY AGAIN' }
                }],
                components: [tekrar]
            });
        });

        collector.on('end', async collected => {
            if (collected.size === 0) {
                await interaction.editReply({
                    embeds: [{
                        color: 0xEF4444,
                        title: '⏰ SÜRE DOLDU',
                        description: 'Seçim yapmadın. Yeniden oynamak için komutu kullan!',
                        footer: { text: 'XRX GAMING SYSTEM' }
                    }],
                    components: []
                });
            }
        });
        return;
    }

    if (!interaction.isButton()) return;
    if (interaction.customId !== 'xrx_tkm_again') return;

    await interaction.reply({
        content: 'Yeni oyun başlatmak için `/tas-kagit-makas` yaz.',
        ephemeral: true
    });
});

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'kredi') return;

    const data = getUserData(interaction.user.id);

    if (data.creditDebt > 0) {
        return interaction.reply({
            content: '❌ Önce mevcut kredi borcunu ödemelisin.',
            ephemeral: true
        });
    }

    if (data.balance > 100) {
        return interaction.reply({
            content: '❌ Kredi almak için bakiyen 100 Coin veya altında olmalı.',
            ephemeral: true
        });
    }

    data.balance += 1250;
    data.creditDebt = 1250;
    data.creditChannelId = interaction.channelId;

    saveEconomy();

    await interaction.reply({
        content:
            `🏦 **XRX BANK**\n\n` +
            `Tebrikler! Kredi başvurun onaylandı.\n\n` +
            `💳 Verilen kredi: **1.250 Coin**\n` +
            `💰 Toplam bakiye: **${data.balance.toLocaleString('tr-TR')} Coin**\n` +
            `📌 Geri ödeme sınırı: **2.000 Coin**\n\n` +
            `🟢 **KREDİ ONAYLANDI**`
    });
});
// =====================================
// XRX SECURITY SYSTEM
// ANTI-CHANNEL + ANTI-ROLE
// =====================================

const KAYITSIZ_GUVENLIK_ROL_ID = '1502576589634928691';

const SECURITY_WINDOW = 15000;
const SECURITY_LIMIT = 3;

const securityTracker = {
    channel: new Map(),
    role: new Map()
};

const processedAuditEntries = new Set();

async function xrxGuvenlikBildir(embed) {
    try {
        const owner = await client.users.fetch(OWNER_ID);
        await owner.send({ embeds: [embed] });
    } catch (error) {
        console.error('XRX SECURITY DM hatası:', error);
    }
}

async function xrxSilmeKontrol(guild, targetId, tur, auditType) {
    try {
        let entry = null;

        for (let i = 0; i < 6; i++) {
            await new Promise(resolve => setTimeout(resolve, 700));

            const logs = await guild.fetchAuditLogs({
                type: auditType,
                limit: 10
            });

            entry = logs.entries.find(e =>
                e.target?.id === targetId &&
                Date.now() - e.createdTimestamp < 10000 &&
                !processedAuditEntries.has(e.id)
            );

            if (entry) break;
        }

        if (!entry || !entry.executor) return;

        processedAuditEntries.add(entry.id);

        const executor = entry.executor;
        const tracker = securityTracker[tur];
        const key = `${guild.id}:${executor.id}`;

        let data = tracker.get(key);

        if (!data || Date.now() - data.start > SECURITY_WINDOW) {
            data = {
                start: Date.now(),
                count: 0,
                triggered: false
            };
        }

        data.count++;
        tracker.set(key, data);

        console.log(`XRX SECURITY: ${executor.tag} | ${tur} | ${data.count}/3`);

        if (data.count < SECURITY_LIMIT || data.triggered) return;

        data.triggered = true;

        let durum = '❌ İşlem uygulanamadı.';

        try {
            if (executor.id === guild.ownerId) {
                throw new Error('Sunucu sahibi korunmaktadır.');
            }

            const member = await guild.members.fetch(executor.id);
            const kayitsiz = await guild.roles.fetch(KAYITSIZ_GUVENLIK_ROL_ID);
            const botMember = await guild.members.fetchMe();

            if (!kayitsiz || kayitsiz.managed) {
                throw new Error('Kayıtsız rolü bulunamadı.');
            }

            if (
                kayitsiz.position >= botMember.roles.highest.position ||
                member.roles.highest.position >= botMember.roles.highest.position
            ) {
                throw new Error('Botun rol sıralaması yetersiz.');
            }

            await member.roles.set(
                [KAYITSIZ_GUVENLIK_ROL_ID],
                `XRX Security: 15 saniyede 3 ${tur} silindi.`
            );

            durum = '✅ Yetkili rolleri kaldırıldı ve Kayıtsız rolü verildi.';

        } catch (error) {
            durum = `❌ ${error.message}`;
            console.error('XRX SECURITY CEZA HATASI:', error);
        }

        const embed = new EmbedBuilder()
            .setColor(0xEF4444)
            .setTitle('🚨 XRX SECURITY SYSTEM')
            .setDescription('**SALDIRI TESPİT EDİLDİ**')
            .addFields(
                {
                    name: '👤 Sorumlu',
                    value: `${executor} (\`${executor.id}\`)`
                },
                {
                    name: '⚠️ Tespit edilen işlem',
                    value: `15 saniyede ${data.count} ${tur === 'channel' ? 'kanal' : 'rol'} silme`
                },
                {
                    name: '🛡️ Uygulanan işlem',
                    value: durum
                },
                {
                    name: '🌐 Sunucu',
                    value: guild.name
                }
            )
            .setFooter({ text: 'XRX SECURITY • AUTOMATIC PROTECTION' })
            .setTimestamp();

        await xrxGuvenlikBildir(embed);
        tracker.delete(key);

    } catch (error) {
        console.error('XRX SECURITY SYSTEM HATASI:', error);
    }
}

client.on(Events.ChannelDelete, channel => {
    if (!channel.guild) return;

    xrxSilmeKontrol(
        channel.guild,
        channel.id,
        'channel',
        AuditLogEvent.ChannelDelete
    );
});

client.on(Events.GuildRoleDelete, role => {
    xrxSilmeKontrol(
        role.guild,
        role.id,
        'role',
        AuditLogEvent.RoleDelete
    );
});

client.login(process.env.DISCORD_TOKEN);

client.once('clientReady', () => {
    client.user.setStatus('dnd');

    client.user.setPresence({
        status: 'dnd',
        activities: client.user.presence?.activities || []
    });

    baslatMacTakibi(client);
});
