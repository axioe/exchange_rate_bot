import { SlashCommandBuilder } from 'discord.js';
import { getCachedHistoricalRate } from '../cache/rate-cache.js';
import { buildSuccessEmbed } from '../utils/embeds.js';
import { formatCurrencyAmount, normalizeCurrencyCode } from '../utils/currency-format.js';
import { EARLIEST_DATA_DATE, isValidDateFormat, todayIso } from '../utils/date.js';
import type { BotCommand } from './types.js';
import {
  NO_CACHE_API_FAILURE_MESSAGE,
  handleCurrencyAutocomplete,
  unsupportedCurrencyMessage,
  validateCurrencyCodes,
} from './currency-shared.js';

/** /히스토리 — 04_command_spec.md 6장 */
export const historyCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName('히스토리')
    .setDescription('특정 과거 날짜의 환율을 조회합니다.')
    .addStringOption((opt) =>
      opt.setName('기준').setDescription('기준 통화 코드').setRequired(true).setAutocomplete(true),
    )
    .addStringOption((opt) =>
      opt.setName('대상').setDescription('대상 통화 코드').setRequired(true).setAutocomplete(true),
    )
    .addStringOption((opt) =>
      opt.setName('날짜').setDescription('조회 날짜 (YYYY-MM-DD)').setRequired(true),
    ),

  async execute(interaction) {
    const base = normalizeCurrencyCode(interaction.options.getString('기준', true));
    const quote = normalizeCurrencyCode(interaction.options.getString('대상', true));
    const date = interaction.options.getString('날짜', true).trim();

    if (!isValidDateFormat(date)) {
      await interaction.reply({
        content: '⚠️ 날짜는 YYYY-MM-DD 형식으로 입력해주세요. (예: 2026-01-01)',
        ephemeral: true,
      });
      return;
    }
    if (date > todayIso()) {
      await interaction.reply({ content: '⚠️ 미래 날짜는 조회할 수 없습니다.', ephemeral: true });
      return;
    }
    if (date < EARLIEST_DATA_DATE) {
      await interaction.reply({
        content: '⚠️ 해당 날짜의 환율 데이터를 찾을 수 없습니다.',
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
      const result =
        base === quote
          ? { rate: 1, rateDate: date, requestedDate: date }
          : await getCachedHistoricalRate(base, quote, date);

      const nonBusinessDayNotice =
        result.rateDate !== date
          ? `\n${date}은(는) 비영업일로, 가장 가까운 영업일(${result.rateDate}) 데이터를 표시합니다.`
          : '';

      const embed = buildSuccessEmbed({
        title: `${base} → ${quote} 환율 (${date} 기준)`,
        description: `1 ${base} = ${formatCurrencyAmount(result.rate, quote)} ${quote}${nonBusinessDayNotice}`,
      });
      await interaction.editReply({ embeds: [embed] });
    } catch {
      await interaction.editReply({ content: NO_CACHE_API_FAILURE_MESSAGE });
    }
  },

  autocomplete: handleCurrencyAutocomplete,
};
