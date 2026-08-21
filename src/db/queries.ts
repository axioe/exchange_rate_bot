import type { HistoricalRate, LatestRate, SupportedCurrency } from '../types/currency.js';
import { getDb } from './index.js';

// ---- latest_rate_cache ----

export function upsertLatestRate(entry: LatestRate): void {
  getDb()
    .prepare(
      `INSERT INTO latest_rate_cache (base_currency, quote_currency, rate, fetched_at, rate_date)
       VALUES (@base, @quote, @rate, @fetchedAt, @rateDate)
       ON CONFLICT (base_currency, quote_currency) DO UPDATE SET
         rate = excluded.rate,
         fetched_at = excluded.fetched_at,
         rate_date = excluded.rate_date`,
    )
    .run(entry);
}

export function getLatestRate(base: string, quote: string): LatestRate | undefined {
  const row = getDb()
    .prepare(
      `SELECT base_currency AS base, quote_currency AS quote, rate, fetched_at AS fetchedAt, rate_date AS rateDate
       FROM latest_rate_cache WHERE base_currency = ? AND quote_currency = ?`,
    )
    .get(base, quote) as LatestRate | undefined;
  return row;
}

// ---- historical_rate ----

export function upsertHistoricalRate(entry: HistoricalRate): void {
  getDb()
    .prepare(
      `INSERT INTO historical_rate (base_currency, quote_currency, rate_date, rate, fetched_at)
       VALUES (@base, @quote, @rateDate, @rate, @fetchedAt)
       ON CONFLICT (base_currency, quote_currency, rate_date) DO UPDATE SET
         rate = excluded.rate,
         fetched_at = excluded.fetched_at`,
    )
    .run(entry);
}

/** 시계열 조회 결과를 트랜잭션으로 일괄 upsert 한다 (/차트, /히스토리 공용). */
export function upsertHistoricalRates(entries: HistoricalRate[]): void {
  const db = getDb();
  const insertMany = db.transaction((rows: HistoricalRate[]) => {
    for (const row of rows) upsertHistoricalRate(row);
  });
  insertMany(entries);
}

export function getHistoricalRate(
  base: string,
  quote: string,
  rateDate: string,
): HistoricalRate | undefined {
  const row = getDb()
    .prepare(
      `SELECT base_currency AS base, quote_currency AS quote, rate_date AS rateDate, rate, fetched_at AS fetchedAt
       FROM historical_rate WHERE base_currency = ? AND quote_currency = ? AND rate_date = ?`,
    )
    .get(base, quote, rateDate) as HistoricalRate | undefined;
  return row;
}

/** 기간 내 시계열 데이터를 날짜 오름차순으로 조회한다. */
export function getHistoricalRateRange(
  base: string,
  quote: string,
  startDate: string,
  endDate: string,
): HistoricalRate[] {
  return getDb()
    .prepare(
      `SELECT base_currency AS base, quote_currency AS quote, rate_date AS rateDate, rate, fetched_at AS fetchedAt
       FROM historical_rate
       WHERE base_currency = ? AND quote_currency = ? AND rate_date BETWEEN ? AND ?
       ORDER BY rate_date ASC`,
    )
    .all(base, quote, startDate, endDate) as HistoricalRate[];
}

// ---- supported_currency ----

export function upsertSupportedCurrencies(currencies: SupportedCurrency[]): void {
  const db = getDb();
  const insertMany = db.transaction((rows: SupportedCurrency[]) => {
    const stmt = db.prepare(
      `INSERT INTO supported_currency (code, name_ko, name_en, updated_at)
       VALUES (@code, @nameKo, @nameEn, @updatedAt)
       ON CONFLICT (code) DO UPDATE SET
         name_en = excluded.name_en,
         updated_at = excluded.updated_at`,
    );
    for (const row of rows) stmt.run(row);
  });
  insertMany(currencies);
}

export function getSupportedCurrencies(): SupportedCurrency[] {
  const rows = getDb()
    .prepare(
      `SELECT code, name_ko AS nameKo, name_en AS nameEn, updated_at AS updatedAt
       FROM supported_currency ORDER BY code ASC`,
    )
    .all() as SupportedCurrency[];
  return rows;
}

/** 수동 매핑된 한국어 통화명을 이미 존재하는 통화 코드 행에 덮어쓴다 (신규 코드는 무시). */
export function setCurrencyKoreanNames(names: Record<string, string>): void {
  const db = getDb();
  const stmt = db.prepare(`UPDATE supported_currency SET name_ko = ? WHERE code = ?`);
  const applyAll = db.transaction((entries: [string, string][]) => {
    for (const [code, nameKo] of entries) stmt.run(nameKo, code);
  });
  applyAll(Object.entries(names));
}
