import { SlashCommandBuilder } from 'discord.js';
import { getCachedCurrencies } from '../cache/rate-cache.js';
import { FREQUENT_CURRENCIES } from '../data/currency-names-ko.js';
import { buildSuccessEmbed } from '../utils/embeds.js';
import type { BotCommand } from './types.js';

const COMMAND_LIST = [
  { name: '/환율', description: '두 통화 간 현재 환율 조회', example: '/환율 기준:USD 대상:KRW' },
  { name: '/변환', description: '금액을 입력하면 환산 금액 계산', example: '/변환 금액:100 기준:USD 대상:KRW' },
  {
    name: '/차트',
    description: '기간별 환율 추이 그래프 제공',
    example: '/차트 기준:USD 대상:KRW 기간:7일',
  },
  {
    name: '/히스토리',
    description: '특정 과거 날짜의 환율 조회',
    example: '/히스토리 기준:USD 대상:KRW 날짜:2026-01-01',
  },
  { name: '/도움말', description: '지원 통화 및 명령어 안내', example: '/도움말' },
];

/** /도움말 — 04_command_spec.md 7장 */
export const helpCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName('도움말')
    .setDescription('봇 사용법과 지원 통화 목록을 안내합니다.'),

  async execute(interaction) {
    await interaction.deferReply();

    const commandListText = COMMAND_LIST.map(
      (c) => `**${c.name}** — ${c.description}\n\`${c.example}\``,
    ).join('\n\n');

    let currenciesField = '통화 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.';
    let frequentField = '-';

    try {
      const currencies = await getCachedCurrencies();
      const byCode = new Map(currencies.map((c) => [c.code, c]));

      frequentField = FREQUENT_CURRENCIES.filter((code) => byCode.has(code))
        .map((code) => {
          const c = byCode.get(code)!;
          return `**${c.code}** ${c.nameKo ?? c.nameEn}`;
        })
        .join(' · ');

      currenciesField = currencies.map((c) => `${c.code}(${c.nameKo ?? c.nameEn})`).join(', ');
    } catch {
      // 캐시/API 모두 실패한 경우 기본 안내 문구를 유지한다.
    }

    const embed = buildSuccessEmbed({
      title: '디스코드 환율 정보 봇 사용법',
      fields: [
        { name: '명령어 목록', value: commandListText },
        { name: '자주 쓰는 통화', value: frequentField },
        { name: '전체 지원 통화', value: currenciesField },
      ],
      footer: '참고용 정보입니다. 실제 거래 시 금융기관 고시 환율을 확인하세요. · 데이터 출처: Frankfurter(ECB)',
    });
    await interaction.editReply({ embeds: [embed] });
  },
};
