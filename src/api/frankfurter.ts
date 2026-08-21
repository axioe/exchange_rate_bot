import { logger } from '../utils/logger.js';
import { FrankfurterServiceError, FrankfurterUserError } from './errors.js';

/**
 * Frankfurter API 어댑터 (03_api_integration_design.md 2장).
 *
 * v1 엔드포인트(https://api.frankfurter.dev/v1)를 기준으로 구현한다. 이 프로젝트가
 * 실행되는 샌드박스 환경은 외부 네트워크 egress가 차단되어 있어 v2 정식 스펙을 이
 * 자리에서 직접 검증하지 못했다 — 실제 배포 전에 https://frankfurter.dev/ 공식 문서와
 * 대조해 재확인해야 한다(03_api_integration_design.md 6장 "향후 확인 필요 사항" 참고).
 * 데이터 소스 교체·버전 변경에 대비해 이 파일 바깥에서는 아래 export된 함수만 사용하도록
 * 얇은 어댑터 계층으로 분리했다.
 */

const BASE_URL = 'https://api.frankfurter.dev/v1';
const REQUEST_TIMEOUT_MS = 5000;

interface RatesResponse {
  amount: number;
  base: string;
  date: string;
  rates: Record<string, number>;
}

interface TimeSeriesResponse {
  amount: number;
  base: string;
  start_date: string;
  end_date: string;
  rates: Record<string, Record<string, number>>;
}

type CurrenciesResponse = Record<string, string>;

async function fetchWithTimeout(url: string, attempt = 1): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: controller.signal });

    if (res.status >= 400 && res.status < 500) {
      const body = await res.text().catch(() => '');
      throw new FrankfurterUserError(`잘못된 요청입니다: ${res.status} ${body}`, res.status);
    }

    if (res.status >= 500) {
      throw new FrankfurterServiceError(`Frankfurter API가 ${res.status}를 응답했습니다.`);
    }

    return res;
  } catch (err) {
    if (err instanceof FrankfurterUserError) throw err;

    // 네트워크 오류/타임아웃/5xx: 03_api_integration_design.md 2.4절 - 1회 즉시 재시도
    if (attempt < 2) {
      logger.warn('Frankfurter API 요청 실패, 재시도합니다', { url, attempt, error: String(err) });
      return fetchWithTimeout(url, attempt + 1);
    }

    logger.error('Frankfurter API 요청이 재시도 후에도 실패했습니다', { url, error: String(err) });
    throw new FrankfurterServiceError('Frankfurter API 요청에 실패했습니다.', err);
  } finally {
    clearTimeout(timeout);
  }
}

async function getJson<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  const res = await fetchWithTimeout(url.toString());
  return (await res.json()) as T;
}

export interface LatestRateResult {
  rate: number;
  rateDate: string;
}

/** 두 통화 간 최신 환율을 조회한다 (/환율, /변환). */
export async function getLatestRate(base: string, quote: string): Promise<LatestRateResult> {
  const data = await getJson<RatesResponse>('/latest', { base, symbols: quote });
  const rate = data.rates[quote];
  if (rate === undefined) {
    throw new FrankfurterUserError(`'${quote}'에 대한 환율을 찾을 수 없습니다.`, 404);
  }
  return { rate, rateDate: data.date };
}

export interface HistoricalRateResult {
  rate: number;
  /** 요청일이 비영업일이면 API가 반환한 가장 가까운 영업일 날짜 */
  rateDate: string;
}

/** 특정 과거 날짜의 환율을 조회한다 (/히스토리). */
export async function getRateOnDate(
  base: string,
  quote: string,
  date: string,
): Promise<HistoricalRateResult> {
  const data = await getJson<RatesResponse>(`/${date}`, { base, symbols: quote });
  const rate = data.rates[quote];
  if (rate === undefined) {
    throw new FrankfurterUserError(`'${quote}'에 대한 환율을 찾을 수 없습니다.`, 404);
  }
  return { rate, rateDate: data.date };
}

export interface TimeSeriesPoint {
  date: string;
  rate: number;
}

/** 기간별 시계열 환율을 조회한다 (/차트). */
export async function getTimeSeries(
  base: string,
  quote: string,
  startDate: string,
  endDate: string,
): Promise<TimeSeriesPoint[]> {
  const data = await getJson<TimeSeriesResponse>(`/${startDate}..${endDate}`, {
    base,
    symbols: quote,
  });

  return Object.entries(data.rates)
    .map(([date, rates]) => ({ date, rate: rates[quote] }))
    .filter((point): point is TimeSeriesPoint => point.rate !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** 지원 통화 목록을 조회한다 (코드 → 영문 통화명). */
export async function getCurrencies(): Promise<CurrenciesResponse> {
  return getJson<CurrenciesResponse>('/currencies', {});
}
