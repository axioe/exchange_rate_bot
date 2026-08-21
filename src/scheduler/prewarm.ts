import cron from 'node-cron';
import { getCachedLatestRate } from '../cache/rate-cache.js';
import { logger } from '../utils/logger.js';

/**
 * 03_api_integration_design.md 3.4절: 매일 17:00 KST(ECB 갱신 이후 시점)에
 * 주요 통화쌍(KRW 기준 상위 조회 통화)의 최신 환율을 미리 갱신해 캐시를 예열한다.
 * 예열 대상 외 통화쌍은 최초 요청 시점에만 API를 호출하는 지연 캐싱으로 처리된다.
 */
const MAJOR_BASE_CURRENCIES = ['USD', 'JPY', 'EUR', 'CNY'];
const TARGET_CURRENCY = 'KRW';

export async function runPrewarmJob(): Promise<void> {
  logger.info('환율 캐시 예열 작업을 시작합니다.');

  for (const base of MAJOR_BASE_CURRENCIES) {
    try {
      await getCachedLatestRate(base, TARGET_CURRENCY);
    } catch (err) {
      logger.warn('캐시 예열 중 환율 조회에 실패했습니다.', {
        base,
        quote: TARGET_CURRENCY,
        error: String(err),
      });
    }
  }

  logger.info('환율 캐시 예열 작업이 완료되었습니다.');
}

export function schedulePrewarmJob(): void {
  cron.schedule('0 17 * * *', () => void runPrewarmJob(), { timezone: 'Asia/Seoul' });
  logger.info('환율 캐시 예열 스케줄러를 등록했습니다. (매일 17:00 KST)');
}
