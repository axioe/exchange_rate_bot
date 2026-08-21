import { EmbedBuilder } from 'discord.js';

/** 02_feature_spec.md 2.2 공통 임베드 스타일 */
export const EMBED_COLOR = {
  success: 0x3b82f6, // 파란색 계열
  error: 0xef4444, // 빨간색 계열
} as const;

export const DISCLAIMER_FOOTER =
  '참고용 정보이며, 실제 거래 시 적용 환율은 금융기관 고시 환율을 별도 확인하세요.';

interface SuccessEmbedOptions {
  title: string;
  description?: string;
  fields?: { name: string; value: string; inline?: boolean }[];
  footer?: string;
  imageUrl?: string;
}

/** 정상 응답용 임베드. 푸터에 참고용 정보 안내 문구를 기본 포함한다. */
export function buildSuccessEmbed(opts: SuccessEmbedOptions): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(EMBED_COLOR.success)
    .setTitle(opts.title)
    .setFooter({ text: opts.footer ?? DISCLAIMER_FOOTER });

  if (opts.description) embed.setDescription(opts.description);
  if (opts.fields?.length) embed.addFields(opts.fields);
  if (opts.imageUrl) embed.setImage(opts.imageUrl);

  return embed;
}
