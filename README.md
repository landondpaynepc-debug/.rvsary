# .revisionary Discord bot

Discord.js bot for support tickets and community moderation. Prefix commands use `$`.

## Server setup

| Setting | Value |
| --- | --- |
| Support panel channel | `1581926586909855784` |
| Ticket category | `1581926942633107516` |
| Staff role | `1581926375667798026` |
| New-member role | `1581926962954375208` |

The panel offers General Support, Management Support, and Purchase Claim. Each member can have one open ticket at a time. Tickets are private text channels in the configured category. Staff can claim and close tickets; a closed ticket can be permanently deleted after a second confirmation.

The `$information` command posts a dark information embed signed by **.revisionary**. `$setup support` posts or refreshes the ticket panel.

## Commands

| Command | Use |
| --- | --- |
| `$help` | List bot commands |
| `$information` | Post the community information embed |
| `$setup support` | Publish the support panel (Administrator) |
| `$supportpanel` | Publish or refresh the support panel (Administrator) |
| `$apply support|management|design` | Start or resume an application in DMs |
| `$reset-applications` | Request an application reset (authorized staff; requires confirmation) |
| `$warn @member reason` | Save a warning and try to DM the member |
| `$warnings @member` | Show saved warnings |
| `$timeout @member minutes reason` | Timeout a member for 1 minute to 28 days |
| `$untimeout @member reason` | Remove a timeout |
| `$kick @member reason` | Kick a member |
| `$ban @member reason` | Ban a member |
| `$unban user-id reason` | Unban by Discord user ID |
| `$clear amount [@user] [contains=text] [reason=text]` | Clear recent matching messages |
| `$say message [#channel]` | Send text as the bot (mentions never ping) |
| `$lock reason` | Lock this channel for @everyone |
| `$unlock reason` | Restore the saved channel permission |
| `$slowmode seconds reason` | Set slowmode; 0 disables it |

The bot removes its old slash commands at startup. Ticket controls and application buttons/menus remain interactive Discord components.

## Discord setup

1. In the Discord Developer Portal, enable **Message Content Intent** and **Server Members Intent** on the Bot page.
2. Invite the bot with the `bot` and `applications.commands` scopes. It needs View Channels, Send Messages, Read Message History, Embed Links, Manage Channels and Manage Roles. Give the staff role access to the ticket category.
3. Copy `.env.example` to `.env` and set `DISCORD_TOKEN`. Do not commit or share the token.
4. Install and start with Node.js 24 or newer:

```sh
npm ci
npm start
```

The bot detects its server from the support panel channel when `GUILD_ID` is empty. It does not clear application data on startup. Keep one running instance and persist `data/state.json` so ticket records and panel IDs survive restarts.

## Render

The service needs the `DISCORD_TOKEN` secret and the settings above. Ensure `ENABLE_MESSAGE_CONTENT=true` only after Message Content Intent is enabled in the Developer Portal. Use a persistent disk mounted at `/var/data` with `DATA_DIR=/var/data` to retain state. Start command: `npm start`.

