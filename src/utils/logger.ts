/** 최소한의 콘솔 로거. 추후 파일 로깅으로 교체 가능하도록 좁은 인터페이스로 유지한다. */
export const logger = {
  info(message: string, meta?: Record<string, unknown>): void {
    console.log(`[INFO] ${message}`, meta ?? '');
  },
  warn(message: string, meta?: Record<string, unknown>): void {
    console.warn(`[WARN] ${message}`, meta ?? '');
  },
  error(message: string, meta?: Record<string, unknown>): void {
    console.error(`[ERROR] ${message}`, meta ?? '');
  },
};
