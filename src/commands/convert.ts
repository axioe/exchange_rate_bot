import { SlashCommandBuilder } from 'discord.js';
import { getCachedLatestRate } from '../cache/rate-cache.js';
import { buildSuccessEmbed } from '../utils/embeds.js';
import { formatCurrencyAmount, normalizeCurrencyCode } from '../utils/currency-format.js';
import type { BotCommand } from './types.js';
import {
  NO_CACHE_API_FAILURE_MESSAGE,
  handleCurrencyAutocomplete,
  unsupportedCurrencyMessage,
  validateCurrencyCodes,
} from './currency-shared.js';

/** 04_command_spec.md 4.2 비고: 상한은 서버 측 로직에서 10^12 미만 검증 */
const AMOUNT_UPPER_BOUND = 1e12;

/** /변환 — 04_command_spec.md 4장 */
export const convertCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName('변환')
    .setDescription('입력한 금액을 다른 통화로 환산합니다.')
    .addNumberOption((opt) =>
      opt.setName('금액').setDescription('환산할 금액').setRequired(true).setMinValue(0.01),
    )
    .addStringOption((opt) =>
      opt.setName('기준').setDescription('기준 통화 코드').setRequired(true).setAutocomplete(true),
    )
    .addStringOption((opt) =>
      opt.setName('대상').setDescription('대상 통화 코드').setRequired(true).setAutocomplete(true),
    ),

  async execute(interaction) {
    const amount = interaction.options.getNumber('금액', true);
    const base = normalizeCurrencyCode(interaction.options.getString('기준', true));
    const quote = normalizeCurrencyCode(interaction.options.getString('대상', true));

    // NUMBER 옵션 + min_value로 Discord가 1차 검증하지만, 상한은 서버에서 별도 검증한다.
    if (!Number.isFinite(amount) || amount <= 0) {
      await interaction.reply({
        content: '⚠️ 올바른 금액을 입력해주세요. (0보다 큰 숫자)',
        ephemeral: true,
      });
      return;
    }
    if (amount >= AMOUNT_UPPER_BOUND) {
      await interaction.reply({
        content: '⚠️ 입력 가능한 금액 범위를 초과했습니다.',
        ephemeral: true,
      });
      return;
    }

    const validation = await validateCurrencyCodes([base, quote]);
    if (!validation.valid) {
      await interaction.reply({
        content: unsupportedCurrencyMessage(validation.invalidCode!),
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply();

    try {
      const rate = base === quote ? 1 : (await getCachedLatestRate(base, quote)).rate;
      const converted = amount * rate;

      const embed = buildSuccessEmbed({
        title: '통화 변환 결과',
        description: `${formatCurrencyAmount(amount, base)} ${base} = ${formatCurrencyAmount(converted, quote)} ${quote}`,
        fields: [
          { name: '적용 환율', value: `1 ${base} = ${formatCurrencyAmount(rate, quote)} ${quote}` },
        ],
      });
      await interaction.editReply({ embeds: [embed] });
    } catch {
      await interaction.editReply({ content: NO_CACHE_API_FAILURE_MESSAGE });
    }
  },

  autocomplete: handleCurrencyAutocomplete,
};
