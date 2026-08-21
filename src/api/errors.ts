/** 잘못된 통화 코드 등 사용자 입력에 기인한 4xx 오류. 재시도하지 않는다. */
export class FrankfurterUserError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'FrankfurterUserError';
  }
}

/** 네트워크 오류, 타임아웃, 5xx 등 재시도 후에도 실패한 서비스 오류. */
export class FrankfurterServiceError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'FrankfurterServiceError';
  }
}
