import {
  getCurrencies as fetchCurrencies,
  getLatestRate as fetchLatestRate,
  getRateOnDate as fetchRateOnDate,
  getTimeSeries as fetchTimeSeries,
  type TimeSeriesPoint,
} from '../api/frankfurter.js';
import { FrankfurterServiceError } from '../api/errors.js';
import {
  getHistoricalRate as dbGetHistoricalRate,
  getHistoricalRateRange,
  getLatestRate as dbGetLatestRate,
  getSupportedCurrencies as dbGetSupportedCurrencies,
  setCurrencyKoreanNames,
  upsertHistoricalRate,
  upsertHistoricalRates,
  upsertLatestRate,
  upsertSupportedCurrencies,
} from '../db/queries.js';
import { CURRENCY_NAMES_KO } from '../data/currency-names-ko.js';
import type { HistoricalRate, LatestRate, SupportedCurrency } from '../types/currency.js';
import { logger } from '../utils/logger.js';
import { MemoryCache } from './memory-cache.js';

/**
 * 캐시 조회 우선순위(메모리 → SQLite → API)와 TTL을 구현한다.
 * TTL 값과 근거는 03_api_integration_design.md 3.1절을 따른다.
 */

const ONE_HOUR_MS = 60 * 60 * 1000;
const SIX_HOURS_MS = 6 * ONE_HOUR_MS;
const TWENTY_FOUR_HOURS_MS = 24 * ONE_HOUR_MS;

const latestRateMemCache = new MemoryCache<LatestRate>(ONE_HOUR_MS);
const currenciesMemCache = new MemoryCache<SupportedCurrency[]>(TWENTY_FOUR_HOURS_MS);

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface RateResult {
  rate: number;
  rateDate: string;
  fetchedAt: string;
  /** true면 API 갱신 실패로 캐시된 이전 데이터를 대신 반환한 것 (02_feature_spec.md 2.4) */
  stale: boolean;
}

/** 최신 환율 조회: 메모리(1h) → SQLite → API 순. TTL: 1시간. */
export async function getCachedLatestRate(base: string, quote: string): Promise<RateResult> {
  const memKey = `${base}:${quote}`;
  const mem = latestRateMemCache.get(memKey);
  if (mem) return { rate: mem.rate, rateDate: mem.rateDate, fetchedAt: mem.fetchedAt, stale: false };

  const cached = dbGetLatestRate(base, quote);
  const cachedIsFresh = cached && Date.now() - new Date(cached.fetchedAt).getTime() < ONE_HOUR_MS;
  if (cached && cachedIsFresh) {
    latestRateMemCache.set(memKey, cached);
    return { rate: cached.rate, rateDate: cached.rateDate, fetchedAt: cached.fetchedAt, stale: false };
  }

  try {
    const fresh = await fetchLatestRate(base, quote);
    const entry: LatestRate = {
      base,
      quote,
      rate: fresh.rate,
      rateDate: fresh.rateDate,
      fetchedAt: new Date().toISOString(),
    };
    upsertLatestRate(entry);
    latestRateMemCache.set(memKey, entry);
    return { rate: entry.rate, rateDate: entry.rateDate, fetchedAt: entry.fetchedAt, stale: false };
  } catch (err) {
    if (err instanceof FrankfurterServiceError && cached) {
      logger.warn('최신 환율 API 실패, 캐시된 이전 데이터로 대체합니다', { base, quote });
      return { rate: cached.rate, rateDate: cached.rateDate, fetchedAt: cached.fetchedAt, stale: true };
    }
    throw err;
  }
}

export interface HistoricalRateResult {
  rate: number;
  /** 요청일이 비영업일이면 API가 반환한 가장 가까운 영업일 날짜 */
  rateDate: string;
  requestedDate: string;
}

/** 특정 과거 날짜의 환율 조회: SQLite 영구 캐시 → API. */
export async function getCachedHistoricalRate(
  base: string,
  quote: string,
  date: string,
): Promise<HistoricalRateResult> {
  const cached = dbGetHistoricalRate(base, quote, date);
  if (cached) {
    return { rate: cached.rate, rateDate: cached.rateDate, requestedDate: date };
  }

  const fresh = await fetchRateOnDate(base, quote, date);
  const fetchedAt = new Date().toISOString();
  // 요청일 키로 캐시해 동일 요청 재조회 시 즉시 히트하도록 하고,
  // 비영업일 대체로 실제 기준일이 다르면 그 날짜로도 함께 캐시해 재사용한다.
  upsertHistoricalRate({ base, quote, rateDate: date, rate: fresh.rate, fetchedAt });
  if (fresh.rateDate !== date) {
    upsertHistoricalRate({ base, quote, rateDate: fresh.rateDate, rate: fresh.rate, fetchedAt });
  }
  return { rate: fresh.rate, rateDate: fresh.rateDate, requestedDate: date };
}

function isTimeSeriesFresh(rows: HistoricalRate[], includesToday: boolean): boolean {
  if (rows.length === 0) return false;
  if (!includesToday) return true; // 완전히 과거 구간은 한 번 캐시하면 영구 재사용
  const todayRow = rows.find((r) => r.rateDate === todayIso());
  if (!todayRow) return false; // 오늘자 데이터가 아직 캐시에 없으면 재조회
  return Date.now() - new Date(todayRow.fetchedAt).getTime() < SIX_HOURS_MS;
}

/**
 * 기간별 시계열 조회: SQLite 캐시 → API.
 * TTL: 과거 구간은 영구, 조회 구간에 오늘 날짜가 포함되면 6시간.
 */
export async function getCachedTimeSeries(
  base: string,
  quote: string,
  startDate: string,
  endDate: string,
): Promise<TimeSeriesPoint[]> {
  const includesToday = endDate >= todayIso();
  const cachedRows = getHistoricalRateRange(base, quote, startDate, endDate);

  if (isTimeSeriesFresh(cachedRows, includesToday)) {
    return cachedRows.map((r) => ({ date: r.rateDate, rate: r.rate }));
  }

  const fresh = await fetchTimeSeries(base, quote, startDate, endDate);
  const fetchedAt = new Date().toISOString();
  upsertHistoricalRates(fresh.map((p) => ({ base, quote, rateDate: p.date, rate: p.rate, fetchedAt })));
  return fresh;
}

/** 지원 통화 목록 조회: 메모리(24h) → SQLite → API 순. */
export async function getCachedCurrencies(): Promise<SupportedCurrency[]> {
  const mem = currenciesMemCache.get('all');
  if (mem) return mem;

  const cached = dbGetSupportedCurrencies();
  const cachedIsFresh =
    cached.length > 0 && Date.now() - new Date(cached[0].updatedAt).getTime() < TWENTY_FOUR_HOURS_MS;
  if (cachedIsFresh) {
    currenciesMemCache.set('all', cached);
    return cached;
  }

  try {
    const fresh = await fetchCurrencies();
    const updatedAt = new Date().toISOString();
    const list: SupportedCurrency[] = Object.entries(fresh).map(([code, nameEn]) => ({
      code,
      nameEn,
      nameKo: null,
      updatedAt,
    }));
    upsertSupportedCurrencies(list);
    setCurrencyKoreanNames(CURRENCY_NAMES_KO);
    // name_ko는 upsert 시 보존되므로(수동 매핑 데이터), 병합된 최신 상태를 다시 읽어 반환한다.
    const merged = dbGetSupportedCurrencies();
    currenciesMemCache.set('all', merged);
    return merged;
  } catch (err) {
    if (err instanceof FrankfurterServiceError && cached.length > 0) {
      logger.warn('지원 통화 목록 API 실패, 캐시된 이전 데이터로 대체합니다');
      currenciesMemCache.set('all', cached);
      return cached;
    }
    throw err;
  }
}
