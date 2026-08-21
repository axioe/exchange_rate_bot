/** ISO 4217 기준 소수 단위를 쓰지 않는 주요 통화 (04_command_spec.md 4.4 반올림 규칙) */
const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF',
  'CLP',
  'DJF',
  'GNF',
  'ISK',
  'JPY',
  'KMF',
  'KRW',
  'PYG',
  'RWF',
  'UGX',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF',
]);

export function isZeroDecimalCurrency(currencyCode: string): boolean {
  return ZERO_DECIMAL_CURRENCIES.has(currencyCode.toUpperCase());
}

/** 사용자 입력 통화 코드를 대문자 ISO 4217 형태로 정규화한다 (04_command_spec.md 2장). */
export function normalizeCurrencyCode(input: string): string {
  return input.trim().toUpperCase();
}

function decimalsFor(currencyCode: string): number {
  return isZeroDecimalCurrency(currencyCode) ? 0 : 2;
}

/** KRW·JPY 등은 정수 반올림, 그 외 통화는 소수 둘째 자리 반올림 */
export function roundForDisplay(value: number, currencyCode: string): number {
  const factor = 10 ** decimalsFor(currencyCode);
  return Math.round(value * factor) / factor;
}

/** 반올림 후 천 단위 구분 기호를 포함한 표시용 문자열로 변환한다. */
export function formatCurrencyAmount(value: number, currencyCode: string): string {
  const decimals = decimalsFor(currencyCode);
  return roundForDisplay(value, currencyCode).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
