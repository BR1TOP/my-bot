const discord = require("discord.js")
const { Client, GatewayIntentBits, ChannelType, EmbedBuilder } = require('discord.js');
const fs = require('fs');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

const TARGET_CHANNEL_ID = '1533876731381813429'; 
const CATEGORY_ID = '1533845730110869504'; 
const WELCOME_CHANNEL_ID = '1371938502127784037'; // الآيدي الجديد ديال الروم

const roomOwners = new Map();
const lockSet = new Set();

const dbFile = './credits.json';
let db = {};
if (fs.existsSync(dbFile)) {
    try {
        db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    } catch (e) {
        db = {};
    }
}

function saveData() {
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
}

function getUserData(userId) {
    if (!db[userId]) {
        db[userId] = { money: 0, credit: 0 };
        saveData();
    }
    return db[userId];
}

client.once('clientReady', () => {
    console.log(`Logged in as ${client.user.tag}!`);
});

// نظام الترحيب
client.on('guildMemberAdd', async member => {
    try {
        // 1. ميساج الخاص (مزيان كيف بغيتيه)
        const dmEmbed = new EmbedBuilder()
            .setColor('#FFFFFF')
            .setTitle('✅ Welcome to the Server!')
            .setDescription(`Welcome ${member} Please check our channels to get verified!`);

        await member.send({ embeds: [dmEmbed] }).catch(() => {});
        
        // 2. ميساج الروم العامة بالآيدي الجديد
        const welcomeChannel = member.guild.channels.cache.get(WELCOME_CHANNEL_ID);
        if (welcomeChannel) {
            await member.user.fetch().catch(() => {});
            const avatarURL = member.user.displayAvatarURL({ dynamic: true, size: 1024 });

            const channelEmbed = new EmbedBuilder()
                .setColor('#FFFFFF')
                .setTitle('WELCOME TO OUR SERVER')
                .setDescription(
                    `**${member.user.username}_${member.user.discriminator !== '0' ? member.user.discriminator : member.id.slice(-5)}**\n\n` +
                    `WELCOME TO OUR CodePulse ⚡ ${member}`
                )
                .setImage(avatarURL);

            await welcomeChannel.send({ embeds: [channelEmbed] }).catch((err) => {
                console.log('Error sending welcome message to channel:', err.message);
            });
        }
    } catch (error) {
        console.error('Error in welcome message:', error);
    }
});

client.on('voiceStateUpdate', async (oldState, newState) => {
    const member = newState.member;
    const guild = newState.guild;

    if (!member || member.user.bot) return;

    if (newState.channelId === TARGET_CHANNEL_ID) {
        if (lockSet.has(member.id)) return;
        lockSet.add(member.id);

        try {
            const sourceChannel = guild.channels.cache.get(TARGET_CHANNEL_ID);
            if (!sourceChannel) {
                lockSet.delete(member.id);
                return;
            }

            const voiceChannel = await guild.channels.create({
                name: `${member.user.username}'s Room`,
                type: ChannelType.GuildVoice,
                parent: CATEGORY_ID || sourceChannel.parentId,
                permissionOverwrites: sourceChannel.permissionOverwrites.cache.map(p => ({
                    id: p.id,
                    allow: p.allow,
                    deny: p.deny,
                    type: p.type
                }))
            });

            roomOwners.set(voiceChannel.id, { ownerId: member.id });

            await member.voice.setChannel(voiceChannel);

            setTimeout(() => {
                lockSet.delete(member.id);
            }, 4000);

            setTimeout(async () => {
                const channelToSend = await guild.channels.fetch(voiceChannel.id).catch(() => null);
                if (!channelToSend) return;

                const embed = new EmbedBuilder()
                    .setColor('#FFFFFF')
                    .setDescription(
                        `**Welcome ${member} to your voice channel!**\n\n` +
                        `| 📝 **name** : changes the name of the vc\n\n` +
                        `| 🔒 **lock/unlock** : locks/unlocks the vc\n\n` +
                        `| ℹ️ **info/stats** : show information vc\n\n` +
                        `| ♾️ **limit** : sets the limit of the vc\n\n` +
                        `| 🔄 **reset** : reset all permissions channel\n\n` +
                        `| 👤+ **permit** : gives a user permission to join the vc\n\n` +
                        `| 👤- **reject** : removes a user permission to join the vc\n\n` +
                        `| 👁️ **hide/unhide** : unhides/hides the vc\n\n` +
                        `| 👑 **owner** : shows the owner of the vc\n\n` +
                        `| 👑 **claim** : claims the vc if the old owner is gone\n\n` +
                        `| ⏱️ **slowmode** : changes the vc slowmode\n\n` +
                        `| 🗑️ **delete** : Deletes your voice channel`
                    )
                    .setFooter({ text: `Type .v <command> to manage your room` });

                await channelToSend.send({ embeds: [embed] }).catch(() => {});
            }, 3000);

            const checkEmpty = setInterval(async () => {
                await voiceChannel.fetch().catch(() => {});
                if (!voiceChannel.members || voiceChannel.members.size === 0) {
                    roomOwners.delete(voiceChannel.id);
                    lockSet.delete(member.id);
                    await voiceChannel.delete().catch(() => {});
                    clearInterval(checkEmpty);
                }
            }, 5000);

        } catch (error) {
            console.error('Error:', error);
            lockSet.delete(member.id);
        }
    }
});

client.on('messageCreate', async message => {
    if (message.author.bot || !message.guild) return;

    if (message.content === '.p' || message.content.startsWith('.p ')) {
        const targetMember = message.mentions.members.first() || message.member;
        
        await targetMember.user.fetch().catch(() => {});
        const bannerURL = targetMember.user.bannerURL({ dynamic: true, size: 1024 }) || targetMember.user.displayAvatarURL({ dynamic: true, size: 1024 });

        const userData = getUserData(targetMember.id);

        const profileEmbed = new EmbedBuilder()
            .setColor('#FFFFFF')
            .setTitle(`📊 Profile: ${targetMember.user.tag}`)
            .setImage(bannerURL)
            .setDescription(`💰 **Money:** ${userData.money}\n💳 **Credit:** ${userData.credit}`);

        return message.reply({ embeds: [profileEmbed] }).catch(() => {});
    }

    if (!message.content.startsWith('.v')) return;

    const args = message.content.slice(2).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    const voiceChannel = message.member.voice.channel;
    if (!voiceChannel) {
        return message.reply({ content: '❌ You must be in a voice channel!' }).catch(() => {});
    }

    const roomData = roomOwners.get(voiceChannel.id);
    if (!roomData) {
        return message.reply({ content: '❌ This voice channel is not managed by the bot!' }).catch(() => {});
    }

    const sendStandardReply = async (text) => {
        const embedReply = new EmbedBuilder()
            .setColor('#FFFFFF')
            .setDescription(`✅ ${message.author}: ${text}`);

        await message.reply({ embeds: [embedReply] }).catch(() => {});
    };

    if (command === 'claim') {
        if (voiceChannel.members.has(roomData.ownerId)) {
            return message.reply({ content: '❌ The original owner is still inside!' }).catch(() => {});
        }
        roomData.ownerId = message.author.id;
        await voiceChannel.setName(`${message.author.username}'s Room`).catch(() => {});
        await sendStandardReply(`You have claimed this voice channel.`);
        return;
    }

    if (command === 'owner') {
        const owner = await message.guild.members.fetch(roomData.ownerId).catch(() => null);
        await sendStandardReply(`The owner of this voice channel is **${owner ? owner.user.tag : 'Unknown'}**.`);
        return;
    }

    if (message.author.id !== roomData.ownerId) {
        return message.reply({ content: '❌ This room is not yours! Use `.v claim` if the owner left.' }).catch(() => {});
    }

    if (command === 'lock') {
        await voiceChannel.permissionOverwrites.edit(message.guild.id, { Connect: false });
        await sendStandardReply(`Your voice channel has been locked.`);
    } 
    else if (command === 'unlock') {
        await voiceChannel.permissionOverwrites.edit(message.guild.id, { Connect: true });
        await sendStandardReply(`Your voice channel has been unlocked.`);
    } 
    else if (command === 'name') {
        const newName = args.join(' ');
        if (!newName) {
            return message.reply({ content: '❌ Please provide a name!' }).catch(() => {});
        }
        await voiceChannel.setName(newName).catch(() => {});
        const embedReply = new EmbedBuilder()
            .setColor('#FFFFFF')
            .setDescription(`✅ ${message.author}: Your **voice channel** has been renamed to **\`${newName}\`**.`);
        await message.reply({ embeds: [embedReply] }).catch(() => {});
    }
    else if (command === 'hide') {
        await voiceChannel.permissionOverwrites.edit(message.guild.id, { ViewChannel: false });
        await sendStandardReply(`Your voice channel has been hidden.`);
    }
    else if (command === 'unhide') {
        await voiceChannel.permissionOverwrites.edit(message.guild.id, { ViewChannel: true });
        await sendStandardReply(`Your voice channel is now unhidden.`);
    }
    else if (command === 'limit') {
        const limit = parseInt(args[0]);
        if (isNaN(limit) || limit < 0 || limit > 99) {
            return message.reply({ content: '❌ Provide a valid limit (0-99).' }).catch(() => {});
        }
        await voiceChannel.setUserLimit(limit).catch(() => {});
        await sendStandardReply(`The user limit has been set to **${limit === 0 ? 'Unlimited' : limit}**.`);
    }
    else if (command === 'slowmode') {
        const seconds = parseInt(args[0]);
        if (isNaN(seconds) || seconds < 0 || seconds > 21600) {
            return message.reply({ content: '❌ Provide valid seconds (0-21600).' }).catch(() => {});
        }
        await voiceChannel.setRateLimitPerUser(seconds).catch(() => {});
        await sendStandardReply(`The slowmode has been set to **${seconds} seconds**.`);
    }
    else if (command === 'permit') {
        const targetMember = message.mentions.members.first();
        if (!targetMember) {
            return message.reply({ content: '❌ Please mention a user! Example: `.v permit @user`' }).catch(() => {});
        }
        await voiceChannel.permissionOverwrites.edit(targetMember.id, { Connect: true });
        await sendStandardReply(`**${targetMember.user.tag}** has been permitted to join.`);
    }
    else if (command === 'reject') {
        const targetMember = message.mentions.members.first();
        if (!targetMember) {
            return message.reply({ content: '❌ Please mention a user! Example: `.v reject @user`' }).catch(() => {});
        }
        await voiceChannel.permissionOverwrites.edit(targetMember.id, { Connect: false });
        if (targetMember.voice.channelId === voiceChannel.id) {
            await targetMember.voice.disconnect().catch(() => {});
        }
        await sendStandardReply(`**${targetMember.user.tag}** has been rejected from the channel.`);
    }
    else if (command === 'reset') {
        await voiceChannel.permissionOverwrites.set([]).catch(() => {});
        await sendStandardReply(`All channel permissions have been reset.`);
    }
    else if (command === 'info' || command === 'stats') {
        const owner = await message.guild.members.fetch(roomData.ownerId).catch(() => null);
        const embedInfo = new EmbedBuilder()
            .setColor('#FFFFFF')
            .setTitle(`📊 Voice Channel Information`)
            .addFields(
                { name: 'Channel Name', value: voiceChannel.name, inline: true },
                { name: 'Owner', value: owner ? owner.user.tag : 'Unknown', inline: true },
                { name: 'User Limit', value: `${voiceChannel.userLimit || 'Unlimited'}`, inline: true },
                { name: 'Slowmode', value: `${voiceChannel.rateLimitPerUser}s`, inline: true },
                { name: 'Members Inside', value: `${voiceChannel.members.size}`, inline: true }
            );
        await message.reply({ embeds: [embedInfo] }).catch(() => {});
    }
    else if (command === 'delete') {
        roomOwners.delete(voiceChannel.id);
        lockSet.delete(message.author.id);
        await sendStandardReply(`Deleting your voice channel...`);
        await voiceChannel.delete().catch(() => {});
    }
});

client.login('MTM4NjM2NDcxMTIyNjA0ODY0Mg.GYNJ85.xGxzgNAb-PW91NFFdSwLwr39Mcyof4CenOkoKk');