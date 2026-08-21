/** ISO 4217 3자리 대문자 통화 코드 (예: "USD", "KRW") */
export type CurrencyCode = string;

export interface SupportedCurrency {
  code: CurrencyCode;
  nameKo: string | null;
  nameEn: string;
  updatedAt: string;
}

export interface LatestRate {
  base: CurrencyCode;
  quote: CurrencyCode;
  rate: number;
  fetchedAt: string;
  rateDate: string;
}

export interface HistoricalRate {
  base: CurrencyCode;
  quote: CurrencyCode;
  rateDate: string;
  rate: number;
  fetchedAt: string;
}
