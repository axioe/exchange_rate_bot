import 'dotenv/config';
import { Client, Events, GatewayIntentBits } from 'discord.js';
import { commands } from './commands/index.js';
import { schedulePrewarmJob } from './scheduler/prewarm.js';
import { logger } from './utils/logger.js';

const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
  throw new Error('DISCORD_BOT_TOKEN 환경변수가 설정되지 않았습니다.');
}

const commandMap = new Map(commands.map((command) => [command.data.name, command]));

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, (readyClient) => {
  logger.info(`디스코드 로그인 완료: ${readyClient.user.tag}`);
  schedulePrewarmJob();
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isChatInputCommand()) {
    const command = commandMap.get(interaction.commandName);
    if (!command) {
      logger.warn('등록되지 않은 커맨드가 호출되었습니다.', { name: interaction.commandName });
      return;
    }

    try {
      await command.execute(interaction);
    } catch (err) {
      logger.error('커맨드 실행 중 오류가 발생했습니다.', {
        name: interaction.commandName,
        error: String(err),
      });
      const content = '❌ 명령 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({ content });
      } else {
        await interaction.reply({ content, ephemeral: true });
      }
    }
    return;
  }

  if (interaction.isAutocomplete()) {
    const command = commandMap.get(interaction.commandName);
    if (!command?.autocomplete) return;

    try {
      await command.autocomplete(interaction);
    } catch (err) {
      logger.error('자동완성 처리 중 오류가 발생했습니다.', {
        name: interaction.commandName,
        error: String(err),
      });
    }
  }
});

client.login(token);
