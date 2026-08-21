const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Frankfurter/ECB 데이터 시작일 (02_feature_spec.md 4.2: 유로 도입 이전 날짜는 조회 대상에서 제외) */
export const EARLIEST_DATA_DATE = '1999-01-04';

export function isValidDateFormat(input: string): boolean {
  if (!DATE_REGEX.test(input)) return false;
  const parsed = new Date(`${input}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === input;
}

/** UTC 기준 오늘 날짜 (YYYY-MM-DD). 서버 실행 위치와 무관하게 일관된 기준일을 준다. */
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function subtractDays(dateIso: string, days: number): string {
  const date = new Date(`${dateIso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

/** "2026-08-21" → "08/21" (차트 통계 필드 표기용) */
export function toMonthDay(dateIso: string): string {
  const [, month, day] = dateIso.split('-');
  return `${month}/${day}`;
}
