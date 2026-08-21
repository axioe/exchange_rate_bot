import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
} from 'discord.js';

export interface BotCommand {
  data: SlashCommandBuilder | SlashCommandOptionsOnlyBuilder;
  execute(interaction: ChatInputCommandInteraction): Promise<void>;
  /** 통화 코드 옵션 등 autocomplete: true로 설정한 옵션이 있는 커맨드만 구현한다. */
  autocomplete?(interaction: AutocompleteInteraction): Promise<void>;
}
