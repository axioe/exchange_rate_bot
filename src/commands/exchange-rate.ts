import { SlashCommandBuilder } from 'discord.js';
import { getCachedLatestRate } from '../cache/rate-cache.js';
import { buildSuccessEmbed } from '../utils/embeds.js';
import { formatCurrencyAmount, normalizeCurrencyCode } from '../utils/currency-format.js';
import type { BotCommand } from './types.js';
import {
  NO_CACHE_API_FAILURE_MESSAGE,
  handleCurrencyAutocomplete,
  sameCurrencyMessage,
  unsupportedCurrencyMessage,
  validateCurrencyCodes,
} from './currency-shared.js';

/** /환율 — 04_command_spec.md 3장 */
export const exchangeRateCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName('환율')
    .setDescription('두 통화 간 현재 환율을 조회합니다.')
    .addStringOption((opt) =>
      opt
        .setName('기준')
        .setDescription('기준 통화 코드 (예: USD)')
        .setRequired(true)
        .setAutocomplete(true),
    )
    .addStringOption((opt) =>
      opt
        .setName('대상')
        .setDescription('대상 통화 코드 (예: KRW)')
        .setRequired(true)
        .setAutocomplete(true),
    ),

  async execute(interaction) {
    const base = normalizeCurrencyCode(interaction.options.getString('기준', true));
    const quote = normalizeCurrencyCode(interaction.options.getString('대상', true));

    const validation = await validateCurrencyCodes([base, quote]);
    if (!validation.valid) {
      await interaction.reply({
        content: unsupportedCurrencyMessage(validation.invalidCode!),
        ephemeral: true,
      });
      return;
    }

    if (base === quote) {
      await interaction.reply({ content: sameCurrencyMessage(base) });
      return;
    }

    // 여기까지의 검증은 보통 메모리 캐시로 즉시 끝나므로 defer 전에 수행한다.
    // 이 시점 이후의 API 호출은 3초를 넘길 수 있어 deferReply로 먼저 응답한다(02_feature_spec.md 2.1).
    await interaction.deferReply();

    try {
      const result = await getCachedLatestRate(base, quote);
      const staleNotice = result.stale
        ? ` — ⚠️ 최신 환율 갱신에 실패하여 이전 데이터를 표시합니다.`
        : '';

      const embed = buildSuccessEmbed({
        title: `${base} → ${quote} 환율`,
        description: `1 ${base} = ${formatCurrencyAmount(result.rate, quote)} ${quote}`,
        fields: [
          {
            name: '기준 시각',
            value: `${result.rateDate} 기준 (Frankfurter/ECB)${staleNotice}`,
          },
        ],
      });
      await interaction.editReply({ embeds: [embed] });
    } catch {
      // deferReply를 이미 공개로 응답했기 때문에 이 시점부터는 ephemeral로 전환할 수 없다
      // (Discord API 제약). 04_command_spec.md 3.5절의 "캐시 없음" 케이스는 예외적으로 공개 응답한다.
      await interaction.editReply({ content: NO_CACHE_API_FAILURE_MESSAGE });
    }
  },

  autocomplete: handleCurrencyAutocomplete,
};
