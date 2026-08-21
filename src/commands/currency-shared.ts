import type { AutocompleteInteraction } from 'discord.js';
import { getCachedCurrencies } from '../cache/rate-cache.js';

export interface CurrencyValidationResult {
  valid: boolean;
  invalidCode?: string;
}

/** 04_command_spec.md 2장: 자동완성 미사용 시에도 서버 측에서 반드시 목록 대조 검증을 수행한다. */
export async function validateCurrencyCodes(codes: string[]): Promise<CurrencyValidationResult> {
  const currencies = await getCachedCurrencies();
  const validCodes = new Set(currencies.map((c) => c.code));
  const invalidCode = codes.find((code) => !validCodes.has(code));
  return invalidCode ? { valid: false, invalidCode } : { valid: true };
}

export function unsupportedCurrencyMessage(code: string): string {
  return `⚠️ '${code}'은(는) 지원하지 않는 통화 코드입니다. /도움말 명령어로 지원 통화 목록을 확인해주세요.`;
}

export function sameCurrencyMessage(code: string): string {
  return `ℹ️ ${code}는 자기 자신과 같으므로 환율은 1입니다.`;
}

export const NO_CACHE_API_FAILURE_MESSAGE =
  '❌ 환율 정보를 가져오지 못했습니다. 잠시 후 다시 시도해주세요.';

/** 기준/대상 옵션에 공통으로 붙이는 통화 코드 자동완성 (04_command_spec.md 2장). */
export async function handleCurrencyAutocomplete(interaction: AutocompleteInteraction): Promise<void> {
  const query = interaction.options.getFocused().toString().toUpperCase();

  let currencies;
  try {
    currencies = await getCachedCurrencies();
  } catch {
    await interaction.respond([]);
    return;
  }

  const filtered = currencies
    .filter(
      (c) =>
        c.code.includes(query) ||
        c.nameEn.toUpperCase().includes(query) ||
        (c.nameKo?.includes(query) ?? false),
    )
    .slice(0, 25)
    .map((c) => ({ name: `${c.code} — ${c.nameKo ?? c.nameEn}`, value: c.code }));

  await interaction.respond(filtered);
}
