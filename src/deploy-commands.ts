import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { commands } from './commands/index.js';
import { logger } from './utils/logger.js';

const token = process.env.DISCORD_BOT_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const guildId = process.env.DISCORD_GUILD_ID;

if (!token || !clientId) {
  throw new Error('DISCORD_BOT_TOKEN과 DISCORD_CLIENT_ID 환경변수가 필요합니다.');
}

const rest = new REST().setToken(token);
const body = commands.map((command) => command.data.toJSON());

// DISCORD_GUILD_ID가 있으면 해당 서버에만 즉시 반영(개발용), 없으면 글로벌 등록(전파에 최대 1시간)
const route = guildId
  ? Routes.applicationGuildCommands(clientId, guildId)
  : Routes.applicationCommands(clientId);

const result = (await rest.put(route, { body })) as unknown[];

logger.info(`슬래시 커맨드 ${result.length}개를 등록했습니다.`, {
  scope: guildId ? `guild:${guildId}` : 'global',
});
