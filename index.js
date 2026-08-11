require('dotenv').config();
const { 
    Client, 
    GatewayIntentBits, 
    Partials, 
    PermissionFlagsBits, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    ModalBuilder, 
    TextInputBuilder, 
    TextInputStyle, 
    EmbedBuilder,
    AttachmentBuilder,
    ActivityType
} = require('discord.js');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const express = require('express');

// Express Uptime Sunucusu
const app = express();
app.get('/', (req, res) => res.send('Bot 7/24 Aktif!'));
app.listen(process.env.PORT || 3000, () => console.log('Uptime web sunucusu çalışıyor.'));

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction]
});

// Hata Yakalayıcılar
client.on('error', (err) => console.error('Bot Genel Hata Yakalandı:', err));
process.on('unhandledRejection', (reason) => console.error('Yakalanamayan Söz Hatası:', reason));

const FORBIDDEN_WORDS = ['.gg', 'allahını', 'peygamberini', 'kitabını', 'sunucumuza'];

const SPOTIFY_TRACKS = [
    'https://open.spotify.com/track/4cODK2wGLETKBW3PvgPWqT',
    'https://open.spotify.com/track/0VjIj92QqP432rm24yRWh0',
    'https://open.spotify.com/track/1dGr1c8CrMLDpV6mviIm21',
    'https://open.spotify.com/track/2takcwOaAZWiXQijPH9yB3'
];

const SETUP_IMAGES = [
    'https://images.unsplash.com/photo-1518173946687-a4c8a383392e?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1534447677768-be436bb09401?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=1000&auto=format&fit=crop'
];

// clientReady uyarısı giderildi
client.once('clientReady', () => {
    console.log(`${client.user.tag} başarıyla giriş yaptı!`);
    client.user.setPresence({
        activities: [{ name: '💎 SAMSUN 💎', type: ActivityType.Listening }],
        status: 'online'
    });
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;

    const lowerContent = message.content.toLowerCase();

    // Filtreleme
    if (FORBIDDEN_WORDS.some(word => lowerContent.includes(word))) {
        if (message.deletable) await message.delete();
        const warn = await message.channel.send(`${message.author}, bu tür ifadeler kullanımı sunucu kuralları gereği yasaktır!`);
        setTimeout(() => warn.delete().catch(() => {}), 5000);
        return;
    }

    if (!message.content.startsWith('.')) return;
    const args = message.content.slice(1).trim().split(/ +/);
    const command = args.shift()?.toLowerCase();

    // .ship @kullanıcı veya .ship ID Komutu
    if (command === 'ship') {
        const targetArg = args[0];
        let targetMember;

        if (targetArg) {
            targetMember = message.mentions.members.first() || await message.guild.members.fetch(targetArg).catch(() => null);
        } else {
            const members = await message.guild.members.fetch().catch(() => message.guild.members.cache);
            const candidates = members.filter(m => !m.user.bot && m.id !== message.author.id);
            targetMember = candidates.random();
        }

        if (!targetMember) return message.reply('Ship yapılacak uygun bir kullanıcı bulunamadı!');
        if (targetMember.id === message.author.id) return message.reply('Kendinle ship yapamazsın!');

        const waitMsg = await message.reply('Ship kartı hazırlanıyor...');
        await processShip(message, message.member, targetMember, waitMsg);
    }

    // .jail
    if (command === 'jail') {
        if (!message.member.roles.cache.has(process.env.STAFF_ROLE_ID) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply('Bu komutu kullanmak için yetkin yok!');
        }

        const targetArg = args[0];
        const reason = args.slice(1).join(' ');
        if (!targetArg || !reason) return message.reply('Kullanım: `.jail @kullanıcı [sebep]`');

        const member = message.mentions.members.first() || await message.guild.members.fetch(targetArg).catch(() => null);
        if (!member) return message.reply('Kullanıcı bulunamadı!');

        if (member.roles.cache.has(process.env.STAFF_ROLE_ID) || member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply('Yetkili bir kullanıcıyı cezalıya atamazsın!');
        }

        try {
            const botMember = await message.guild.members.fetchMe();
            
            // Botun kendi en yüksek rolünden DÜŞÜK olan rolleri sil (Hiyerarşi hatasını engeller)
            const rolesToRemove = member.roles.cache.filter(r => 
                r.id !== message.guild.id && 
                r.id !== process.env.JAIL_ROLE_ID && 
                r.position < botMember.roles.highest.position
            );

            await member.roles.remove(rolesToRemove);
            await member.roles.add(process.env.JAIL_ROLE_ID);

            message.channel.send(`${member.user.tag} kullanıcısı cezalıya atıldı. Sebep: **${reason}**`);
            member.send(`**${message.guild.name}** sunucusunda **${message.author.tag}** tarafından **${reason}** sebebiyle cezalıya atıldınız.`).catch(() => {});
        } catch (err) {
            console.error('Jail İşlem Hatası:', err);
            message.reply('Jail işlemi uygulanırken bir hata oluştu. Botun rolünün sunucudaki diğer rollerin üstünde olduğundan emin olun.');
        }
    }

    // .unjail
    if (command === 'unjail') {
        if (!message.member.roles.cache.has(process.env.STAFF_ROLE_ID) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply('Bu komutu kullanmak için yetkin yok!');
        }

        const targetArg = args[0];
        if (!targetArg) return message.reply('Kullanım: `.unjail @kullanıcı`');

        const member = message.mentions.members.first() || await message.guild.members.fetch(targetArg).catch(() => null);
        if (!member) return message.reply('Kullanıcı bulunamadı!');

        try {
            await member.roles.remove(process.env.JAIL_ROLE_ID);
            if (process.env.UNREGISTERED_ROLE_ID) {
                await member.roles.add(process.env.UNREGISTERED_ROLE_ID);
            }

            message.channel.send(`${member.user.tag} kullanıcısı cezalıdan çıkarıldı.`);
            member.send(`**${message.guild.name}** sunucusunda cezanız kaldırılmıştır.`).catch(() => {});
        } catch (err) {
            console.error('Unjail İşlem Hatası:', err);
            message.reply('Unjail işlemi uygulanırken bir hata oluştu. Botun rol hiyerarşisini kontrol edin.');
        }
    }

    // .setup
    if (command === 'setup') {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply('Bu paneli kurmak için Yönetici yetkisi gerekiyor.');
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_itiraf').setLabel('İtiraf Et').setStyle(ButtonStyle.Primary).setEmoji('🤫'),
            new ButtonBuilder().setCustomId('btn_ship').setLabel('Shiple').setStyle(ButtonStyle.Danger).setEmoji('❤️')
        );

        const randomSetupImg = SETUP_IMAGES[Math.floor(Math.random() * SETUP_IMAGES.length)];

        const embed = new EmbedBuilder()
            .setTitle('İtiraf & Ship Sistemi')
            .setDescription('Aşağıdaki butonları kullanarak gizli itirafta bulunabilir veya rastgele birisiyle ship kartı oluşturabilirsin!')
            .setImage(randomSetupImg)
            .setColor('LuminousVividPink');

        await message.channel.send({ embeds: [embed], components: [row] });
        message.delete().catch(() => {});
    }
});

// Interaction Handling
client.on('interactionCreate', async (interaction) => {
    if (interaction.isButton()) {
        if (interaction.customId === 'btn_itiraf') {
            const modal = new ModalBuilder().setCustomId('modal_itiraf').setTitle('İtiraf Gönder');
            const input = new TextInputBuilder()
                .setCustomId('itiraf_metni')
                .setLabel('İtirafınız nedir?')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Buraya yazın...')
                .setRequired(true);

            modal.addComponents(new ActionRowBuilder().addComponents(input));
            await interaction.showModal(modal);
        }

        if (interaction.customId === 'btn_ship') {
            await interaction.deferReply({ flags: 64 });

            let candidates = interaction.guild.members.cache.filter(m => !m.user.bot && m.id !== interaction.user.id);
            
            if (candidates.size === 0) {
                const fetched = await interaction.guild.members.fetch().catch(() => null);
                if (fetched) candidates = fetched.filter(m => !m.user.bot && m.id !== interaction.user.id);
            }

            const targetMember = candidates.random();

            if (!targetMember) {
                return interaction.editReply({ content: 'Ship yapacak uygun üye bulunamadı!' });
            }

            await processShip(interaction, interaction.member, targetMember);
        }

        if (['ship_tanis', 'ship_saril', 'ship_evlen'].includes(interaction.customId)) {
            const actions = {
                'ship_tanis': '🤝 Tanışma isteği gönderildi!',
                'ship_saril': '🫂 Sımsıkı sarıldınız!',
                'ship_evlen': '💍 Evlilik teklifi yapıldı! Tebrikler!'
            };
            await interaction.reply({ content: actions[interaction.customId], flags: 64 });
        }
    }

    if (interaction.isModalSubmit()) {
        if (interaction.customId === 'modal_itiraf') {
            await interaction.deferReply({ flags: 64 });

            const confessionText = interaction.fields.getTextInputValue('itiraf_metni');

            const canvas = createCanvas(1600, 800);
            const ctx = canvas.getContext('2d');

            try {
                const bg = await loadImage('https://i.imgur.com/54vCpbO.png');
                ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
            } catch (e) {
                ctx.fillStyle = '#2b2d31';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }

            ctx.fillStyle = '#8B0000';
            ctx.font = 'bold 85px sans-serif';
            ctx.textAlign = 'center';

            const words = confessionText.split(' ');
            let line = '';
            let lines = [];
            for (let n = 0; n < words.length; n++) {
                let testLine = line + words[n] + ' ';
                let metrics = ctx.measureText(testLine);
                if (metrics.width > 1300 && n > 0) {
                    lines.push(line);
                    line = words[n] + ' ';
                } else {
                    line = testLine;
                }
            }
            lines.push(line);

            let startY = 400 - (lines.length * 45);
            for (let i = 0; i < lines.length; i++) {
                ctx.fillText(lines[i], 800, startY + (i * 95));
            }

            const attachment = new AttachmentBuilder(await canvas.encode('png'), { name: 'itiraf.png' });

            const confChannel = interaction.guild.channels.cache.get(process.env.CONFESSION_CHANNEL_ID);
            if (confChannel) {
                await confChannel.send({ files: [attachment] });
            }

            const logChannel = interaction.guild.channels.cache.get(process.env.CONFESSION_LOG_CHANNEL_ID);
            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setTitle('İtiraf Log')
                    .addFields(
                        { name: 'Gönderen Kullanıcı', value: `${interaction.user} (${interaction.user.id})` },
                        { name: 'İtiraf', value: confessionText }
                    )
                    .setTimestamp();
                await logChannel.send({ embeds: [logEmbed] });
            }

            await interaction.editReply({ content: 'İtirafınız başarıyla anonim olarak gönderildi.' });
        }
    }
});

// Vektörel Siyah Kalp Çizimi
function drawHeart(ctx, x, y, size, color) {
    ctx.save();
    ctx.beginPath();
    ctx.fillStyle = color;
    const topCurveHeight = size * 0.3;
    ctx.moveTo(x, y + topCurveHeight);
    ctx.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + topCurveHeight);
    ctx.bezierCurveTo(x - size / 2, y + (size + topCurveHeight) / 2, x, y + size, x, y + size);
    ctx.bezierCurveTo(x, y + size, x + size / 2, y + (size + topCurveHeight) / 2, x + size / 2, y + topCurveHeight);
    ctx.bezierCurveTo(x + size / 2, y, x, y, x, y + topCurveHeight);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

async function processShip(context, user1, user2, waitMsg = null) {
    const percentage = Math.floor(Math.random() * 101);

    const canvas = createCanvas(500, 500);
    const ctx = canvas.getContext('2d');

    try {
        const bg = await loadImage('https://i.imgur.com/796IF39.png');
        ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
    } catch (e) {
        ctx.fillStyle = '#1e1f22';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const avatar1 = await loadImage(user1.user.displayAvatarURL({ extension: 'png', size: 128 }));
    const avatar2 = await loadImage(user2.user.displayAvatarURL({ extension: 'png', size: 128 }));

    // Sol Avatar
    ctx.save();
    ctx.beginPath();
    ctx.arc(100, 250, 60, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar1, 40, 190, 120, 120);
    ctx.restore();

    // Sağ Avatar
    ctx.save();
    ctx.beginPath();
    ctx.arc(400, 250, 60, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar2, 340, 190, 120, 120);
    ctx.restore();

    // Siyah Kalp Çizimi
    const heartSize = 40 + (percentage * 0.5);
    drawHeart(ctx, 250, 220 - (heartSize / 2), heartSize, '#000000');

    // Ship Yüzde Yazısı
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`%${percentage}`, 250, 340);

    const attachment = new AttachmentBuilder(await canvas.encode('png'), { name: 'ship.png' });

    const components = [];
    const actionRow = new ActionRowBuilder();

    if (percentage >= 50) actionRow.addComponents(new ButtonBuilder().setCustomId('ship_tanis').setLabel('Tanış').setStyle(ButtonStyle.Primary));
    if (percentage >= 70) actionRow.addComponents(new ButtonBuilder().setCustomId('ship_saril').setLabel('Sarıl').setStyle(ButtonStyle.Success));
    if (percentage >= 85) actionRow.addComponents(new ButtonBuilder().setCustomId('ship_evlen').setLabel('Evlen').setStyle(ButtonStyle.Danger));

    if (actionRow.components.length > 0) components.push(actionRow);

    let messageContent = `**${user1.user.username}** x **${user2.user.username}** uyuşma oranı: **%${percentage}**`;

    if (percentage >= 50) {
        const randomTrack = SPOTIFY_TRACKS[Math.floor(Math.random() * SPOTIFY_TRACKS.length)];
        messageContent += `\n\n🎶 **Uyum Müziğiniz:** ${randomTrack}`;
    }

    const shipChannel = context.guild.channels.cache.get(process.env.SHIP_CHANNEL_ID);

    if (shipChannel) {
        await shipChannel.send({ content: messageContent, files: [attachment], components });
        if (waitMsg) {
            await waitMsg.edit({ content: 'Ship kartınız Ship kanalında paylaşıldı!' });
        } else {
            await context.editReply({ content: 'Ship kartınız Ship kanalında paylaşıldı!' });
        }
    } else {
        if (waitMsg) {
            await waitMsg.edit({ content: messageContent, files: [attachment], components });
        } else {
            await context.editReply({ content: messageContent, files: [attachment], components });
        }
    }
}

client.login(process.env.DISCORD_TOKEN);