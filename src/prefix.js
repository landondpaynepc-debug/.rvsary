import { ContainerBuilder, MediaGalleryBuilder, MessageFlags, PermissionFlagsBits as P, TextDisplayBuilder } from 'discord.js';
import { canResetApplications } from './applications.js';
import { UserError } from './tickets.js';

const PREFIX = '$';
const MOD_COMMANDS = ['warn', 'warnings', 'timeout', 'untimeout', 'kick', 'ban', 'unban', 'clear', 'say', 'lock', 'unlock', 'slowmode'];
const resetPrompts = new Map();

function moderationOptions(message, command, args) {
  const mention = message.mentions.users.first() ?? null;
  const restAfterMention = mention ? args.join(' ').replace(/<@!?\d+>/, '').trim() : args.join(' ').trim();
  const reasonStart = command === 'timeout' ? restAfterMention.replace(/^\d+\s*/, '') : restAfterMention;
  const channelMention = message.mentions.channels.first() ?? null;
  const clearContains = args.find(value => value.startsWith('contains='))?.slice(9) ?? null;
  const clearReason = args.find(value => value.startsWith('reason='))?.slice(7) ?? null;
  return {
    getString(name) {
      if (name === 'reason') return command === 'unban' ? args.slice(1).join(' ').trim() || null
        : command === 'clear' ? clearReason : command === 'say' ? null : reasonStart || null;
      if (name === 'user-id') return command === 'unban' ? args[0] ?? null : null;
      if (name === 'contains') return clearContains;
      if (name === 'message') return command === 'say' ? args.filter(value => !/^<#\d+>$/.test(value)).join(' ').trim() || null : null;
      return null;
    },
    getInteger(name) {
      const raw = name === 'minutes' ? restAfterMention.match(/^\d+/)?.[0]
        : name === 'amount' || name === 'seconds' ? args[0] : null;
      const value = Number(raw);
      return Number.isInteger(value) ? value : null;
    },
    getUser(name) { return ['member', 'user'].includes(name) ? mention : null; },
    getChannel(name) { return name === 'channel' ? channelMention : null; },
  };
}

export function informationPayload() {
  const banner = 'https://raw.githubusercontent.com/landondpaynepc-debug/.rvsary/main/assets/revisionary-banner.jpg';
  const text = [
    '# Information',
    '**.REVISIONARY  /  COMMUNITY INFORMATION DESK**',
    '',
    '**We are pleased to announce that the server is officially returning.**',
    '',
    'After a period of temporary inactivity, we have taken the time to carefully restructure and improve multiple aspects of the community. This return is not simply a reactivation — it is a deliberate upgrade focused on stability, organization, and long-term quality.',
    '',
    'Over the past weeks, significant effort has been invested into refining the server’s foundation. Channels have been reorganized for clearer navigation, moderation systems have been strengthened, and overall performance and user experience have been prioritized. The goal has been to create a more reliable, professional, and welcoming environment for every member.',
    '',
    'Moving forward, you can expect a more consistent presence, higher standards of communication, and a renewed commitment to maintaining a structured and respectful community. Updates will continue to be rolled out thoughtfully, with quality taking precedence over rushed changes.',
    '',
    'We appreciate the patience of those who have remained with us during this transition. Your continued support is valued, and we look forward to rebuilding stronger together.',
    '',
    '*Welcome back.*',
    '*The next chapter begins now.*',
    '',
    '*The .revisionary Team*',
  ].join('\\n');
  const panel = new ContainerBuilder()
    .setAccentColor(0xd4ad65)
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: banner }, description: '.revisionary banner' }))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  return { components: [panel], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

export async function handlePrefixMessage(message, { config, moderation, applications, publishPanel }) {
  if (!message.guild || message.author.bot || !message.content.startsWith(PREFIX)) return false;
  const tokens = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = (tokens.shift() || '').toLowerCase();
  const args = tokens;
  if (!command) return false;
  const knownCommands = new Set(['help', 'information', 'info', 'setup', 'support-panel', 'supportpanel', 'apply', 'reset-applications', ...MOD_COMMANDS]);
  if (knownCommands.has(command)) await message.delete().catch(() => {});
  const send = content => message.channel.send({ content, allowedMentions: { parse: [] } });

  try {
    if (command === 'help') {
      return send([
        '**.revisionary commands**',
        '$information — view the community information desk',
        '$setup support — publish or refresh the support panel (administrator)',
        '$supportpanel — publish or refresh the support panel (administrator)',
        '$apply <support|management|design> — start or resume an application',
        '$reset-applications [confirm] — clear application records (authorized staff)',
        ...MOD_COMMANDS.map(name => '$' + name),
      ].join('\n'));
    }
    if (['information', 'info'].includes(command)) {
      const payload = informationPayload();
      let matches = [];
      try {
        const recent = await message.channel.messages.fetch({ limit: 50 });
        matches = [...recent.values()]
          .filter(item => {
            if (item.author.id !== message.client.user.id) return false;
            const legacyEmbed = item.embeds.some(embed =>
              (embed.title || '').trim().toLowerCase() === 'information'
              || (embed.author?.name || '').toLowerCase().includes('community information desk')
              || (embed.footer?.text || '').includes('THE .REVISIONARY TEAM'));
            const componentPanel = item.components?.some(component => {
              try { return JSON.stringify(component.toJSON?.() ?? component).includes('COMMUNITY INFORMATION DESK'); }
              catch { return false; }
            });
            return legacyEmbed || componentPanel;
          })
          .sort((left, right) => right.createdTimestamp - left.createdTimestamp);
      } catch {}
      if (matches.length) {
        await matches[0].edit(payload);
        await Promise.allSettled(matches.slice(1).map(item => item.delete()));
      } else await message.channel.send(payload);
      return true;
    }
    if (['setup', 'support-panel', 'supportpanel'].includes(command)) {
      if (!message.member.permissions.has(P.Administrator)) throw new UserError('Only administrators can publish the support panel.');
      if (!['support', 'dashboard'].includes((args[0] || 'support').toLowerCase())) throw new UserError('Use $supportpanel to publish the support panel.');
      const panel = await publishPanel(message.guild, 'dashboard');
      return send('Support panel ready: ' + panel);
    }
    if (command === 'apply') return send(await applications.begin(message.author, (args[0] || '').toLowerCase()));
    if (command === 'reset-applications') {
      const member = await message.guild.members.fetch({ user: message.author.id, force: true });
      if (!canResetApplications(member, config)) throw new UserError('Only the authorized reset role or an administrator can reset applications.');
      const pending = resetPrompts.get(message.author.id);
      if (args[0]?.toLowerCase() !== 'confirm') {
        resetPrompts.set(message.author.id, Date.now() + 60_000);
        return send('This clears saved application drafts, reviews and decisions. Existing member roles are kept. Confirm within 60 seconds with $reset-applications confirm.');
      }
      if (!pending || pending < Date.now()) throw new UserError('The confirmation expired. Run $reset-applications first.');
      resetPrompts.delete(message.author.id);
      const result = await applications.resetAllOnce('manual:' + Date.now() + ':' + message.author.id, message.author.id);
      return send('Application reset complete: ' + result.cleared + ' record(s) cleared.' + (result.cleanupPending ? ' Review-message cleanup will retry.' : ''));
    }
    if (MOD_COMMANDS.includes(command)) {
      const interaction = { commandName: command, guild: message.guild, channel: message.channel, user: message.author,
        options: moderationOptions(message, command, args) };
      return send(await moderation.run(interaction));
    }
    return false;
  } catch (error) {
    const response = error instanceof UserError ? error.message : 'That command failed. Please check the bot logs and permissions.';
    if (!(error instanceof UserError)) console.error('$' + command + ' failed:', error.message);
    await send(response);
    return true;
  }
}
