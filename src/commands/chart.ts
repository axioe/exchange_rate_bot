import { AttachmentBuilder, SlashCommandBuilder } from 'discord.js';
import { getCachedTimeSeries } from '../cache/rate-cache.js';
import { renderRateLineChart } from '../charts/rate-chart.js';
import { buildSuccessEmbed } from '../utils/embeds.js';
import { formatCurrencyAmount, normalizeCurrencyCode } from '../utils/currency-format.js';
import { subtractDays, todayIso, toMonthDay } from '../utils/date.js';
import { logger } from '../utils/logger.js';
import { computeTimeSeriesStats } from '../utils/timeseries-stats.js';
import type { BotCommand } from './types.js';
import {
  NO_CACHE_API_FAILURE_MESSAGE,
  handleCurrencyAutocomplete,
  unsupportedCurrencyMessage,
  validateCurrencyCodes,
} from './currency-shared.js';

/** 04_command_spec.md 5.2 비고: choices: 7일, 30일, 1년 */
const PERIOD_DAYS: Record<string, number> = { '7일': 7, '30일': 30, '1년': 365 };
const DEFAULT_PERIOD = '7일';

function buildStatsFields(
  quote: string,
  stats: ReturnType<typeof computeTimeSeriesStats>,
): { name: string; value: string }[] {
  const sign = stats.changePercent >= 0 ? '+' : '';
  return [
    {
      name: '기간 내 변동',
      value: `${sign}${stats.changePercent.toFixed(2)}% (${formatCurrencyAmount(stats.startRate, quote)} → ${formatCurrencyAmount(stats.endRate, quote)})`,
    },
    {
      name: '최고 / 최저 / 평균',
      value: `${formatCurrencyAmount(stats.max.rate, quote)}(${toMonthDay(stats.max.date)}) / ${formatCurrencyAmount(stats.min.rate, quote)}(${toMonthDay(stats.min.date)}) / ${formatCurrencyAmount(stats.average, quote)}`,
    },
  ];
}

/** /차트 — 04_command_spec.md 5장 */
export const chartCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName('차트')
    .setDescription('특정 통화쌍의 최근 환율 추이를 그래프로 보여줍니다.')
    .addStringOption((opt) =>
      opt.setName('기준').setDescription('기준 통화 코드').setRequired(true).setAutocomplete(true),
    )
    .addStringOption((opt) =>
      opt.setName('대상').setDescription('대상 통화 코드').setRequired(true).setAutocomplete(true),
    )
    .addStringOption((opt) =>
      opt
        .setName('기간')
        .setDescription('조회 기간 (기본값: 7일)')
        .setRequired(false)
        .addChoices(
          { name: '7일', value: '7일' },
          { name: '30일', value: '30일' },
          { name: '1년', value: '1년' },
        ),
    ),

  async execute(interaction) {
    const base = normalizeCurrencyCode(interaction.options.getString('기준', true));
    const quote = normalizeCurrencyCode(interaction.options.getString('대상', true));
    const period = interaction.options.getString('기간') ?? DEFAULT_PERIOD;
    const days = PERIOD_DAYS[period] ?? PERIOD_DAYS[DEFAULT_PERIOD];

    const validation = await validateCurrencyCodes([base, quote]);
    if (!validation.valid) {
      await interaction.reply({
        content: unsupportedCurrencyMessage(validation.invalidCode!),
        ephemeral: true,
      });
      return;
    }

    if (base === quote) {
      await interaction.reply({
        content: 'ℹ️ 기준 통화와 대상 통화가 같아 차트를 표시할 수 없습니다.',
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply();

    const endDate = todayIso();
    const startDate = subtractDays(endDate, days);

    try {
      const points = await getCachedTimeSeries(base, quote, startDate, endDate);

      if (points.length < 2) {
        await interaction.editReply({
          content: '⚠️ 선택한 기간의 데이터가 충분하지 않습니다. 다른 기간을 선택해주세요.',
        });
        return;
      }

      const stats = computeTimeSeriesStats(points);
      const fields = buildStatsFields(quote, stats);
      const title = `${base} → ${quote} 환율 추이 (최근 ${period})`;

      let imageBuffer: Buffer | null = null;
      try {
        imageBuffer = await renderRateLineChart({ base, quote, points });
      } catch (err) {
        logger.error('차트 이미지 생성에 실패했습니다.', { base, quote, error: String(err) });
      }

      if (imageBuffer) {
        const attachment = new AttachmentBuilder(imageBuffer, { name: 'chart.png' });
        const embed = buildSuccessEmbed({ title, fields, imageUrl: 'attachment://chart.png' });
        await interaction.editReply({ embeds: [embed], files: [attachment] });
      } else {
        const embed = buildSuccessEmbed({
          title,
          description: '⚠️ 그래프 생성에 실패하여 텍스트로 대체 응답합니다.',
          fields,
        });
        await interaction.editReply({ embeds: [embed] });
      }
    } catch {
      await interaction.editReply({ content: NO_CACHE_API_FAILURE_MESSAGE });
    }
  },

  autocomplete: handleCurrencyAutocomplete,
};
