# 디스코드 환율 정보 봇 — API 연동 설계서

- 작성자: 김영현 · 작성일: 2026-08-21 · 버전: v0.1 (초안)
- 상위 문서: `01_requirements_overview.md` (v0.1), `02_feature_spec.md` (v0.1)

## 1. 목적 및 범위

요구사항 정의서 6장에서 채택한 Frankfurter API를 1차 데이터 소스로 하여, 실제 연동 방식·캐싱 전략·에러 처리·데이터 저장 구조를 정의한다. 보조 데이터 소스인 한국수출입은행 Open API는 MVP 이후 도입을 전제로 연동 방식만 함께 정리한다.

## 2. Frankfurter API 연동 설계 (1차, 필수)

### 2.1 개요

Frankfurter는 유럽중앙은행(ECB) 등 각국 중앙은행이 발표하는 환율을 기반으로 제공되는 무료 공개 API로, 인증키가 필요 없고 별도의 호출 쿼터 제한이 없다. 다만 남용 방지를 위한 요청 빈도 제한(rate limit)은 있을 수 있으므로, 3장의 캐싱 전략으로 호출량을 최소화한다.

- 현재 버전: v2 (기존 v1도 계속 지원되나 신규 개발은 v2 기준으로 진행)
- Base URL: `https://api.frankfurter.dev/v2/`
- 인증: 불필요
- 데이터 범위: 84개 중앙은행 발표 기준 201개 통화, 1948년부터의 히스토리 제공

### 2.2 사용 엔드포인트

| 용도 | 엔드포인트 | 비고 |
|---|---|---|
| 최신 환율 조회 | `GET /v2/rates?base={from}&symbols={to}` | /환율, /변환 |
| 특정 통화쌍 환율 | `GET /v2/rate/{base}/{quote}` | /환율, /변환 (단일 쌍 조회 시 우선 사용) |
| 지원 통화 목록 | `GET /v2/currencies` | /도움말, 입력값 유효성 검사용 캐시 |
| 기간별 시계열 | `GET /v2/rates?base={from}&symbols={to}&start={시작일}&end={종료일}` (또는 v1 `/{시작일}..{종료일}` 형식) | /차트 |
| 특정 과거 날짜 | `GET /v2/rates?base={from}&symbols={to}&date={날짜}` | /히스토리 |

참고: v2 엔드포인트 세부 파라미터명은 공식 문서(https://frankfurter.dev/)를 기준으로 실제 구현 시 재확인한다. 구조 변경 시 v1(`https://api.frankfurter.dev/v1/latest`, `/v1/{date}`, `/v1/{시작일}..{종료일}`, `/v1/currencies`)로 대체 가능하도록 API 클라이언트를 얇은 어댑터 계층으로 분리해 설계한다.

### 2.3 요청/응답 처리 원칙

- 모든 외부 API 호출은 별도 모듈(`src/api/frankfurter.ts` 등)로 분리하여, 향후 데이터 소스 교체 시 명령어 로직을 수정하지 않도록 한다.
- 응답 통화 값은 부동소수점 오차를 피하기 위해 내부적으로 문자열 또는 정수(최소 단위) 기반으로 다루는 것을 권장하며, 최종 표시 시점에만 반올림한다.
- 타임아웃: 5초 기준으로 설정, 초과 시 재시도 로직(2.4절)으로 전환

### 2.4 오류 처리 및 재시도

- 네트워크 오류/5xx 응답: 1회 즉시 재시도 → 재실패 시 캐시된 이전 데이터로 폴백 → 캐시도 없으면 사용자 안내 메시지 반환
- 4xx 응답(잘못된 통화 코드 등): 재시도하지 않고 즉시 사용자 입력 오류로 처리
- 모든 실패 케이스는 서버 로그(추후 파일 또는 콘솔)에 요청 파라미터·오류 내용 기록

## 3. 캐싱 전략

### 3.1 캐시 대상 및 TTL

| 데이터 종류 | 캐시 방식 | TTL(권장) | 근거 |
|---|---|---|---|
| 최신 환율(통화쌍별) | 메모리 캐시 + SQLite 백업 | 1시간 | Frankfurter는 영업일 기준 1일 1회(약 16:00 CET) 갱신되므로 짧은 TTL로도 충분히 최신성 확보하면서 호출 최소화 |
| 지원 통화 목록 | 메모리 캐시 | 24시간 | 통화 목록은 거의 변경되지 않음 |
| 특정 날짜 히스토리 조회 결과 | SQLite 캐시 테이블 (영구) | 만료 없음 | 과거 확정 데이터는 값이 변하지 않으므로 한 번 조회 후 영구 저장 가능 |
| 기간별 시계열(차트용) | SQLite 캐시 테이블 | 6시간 (당일 데이터 포함 구간만) | 과거 구간은 영구 캐시하되, 조회 구간에 오늘 날짜가 포함되면 짧은 TTL 적용 |

### 3.2 캐시 조회 우선순위

1. 프로세스 메모리 캐시 확인 (재시작 시 초기화)
2. 메모리에 없으면 SQLite 캐시 테이블 확인
3. 둘 다 없거나 TTL 만료 시 외부 API 호출 → 결과를 메모리·SQLite 양쪽에 저장

### 3.3 SQLite 스키마 (초안)

```sql
-- 통화쌍별 최신 환율 캐시
CREATE TABLE latest_rate_cache (
  base_currency   TEXT NOT NULL,
  quote_currency  TEXT NOT NULL,
  rate            REAL NOT NULL,
  fetched_at      TEXT NOT NULL,   -- ISO8601, API 호출 시각
  rate_date       TEXT NOT NULL,   -- API가 반환한 기준일
  PRIMARY KEY (base_currency, quote_currency)
);

-- 특정 날짜 환율 (영구 캐시)
CREATE TABLE historical_rate (
  base_currency   TEXT NOT NULL,
  quote_currency  TEXT NOT NULL,
  rate_date       TEXT NOT NULL,   -- YYYY-MM-DD
  rate            REAL NOT NULL,
  fetched_at      TEXT NOT NULL,
  PRIMARY KEY (base_currency, quote_currency, rate_date)
);

-- 지원 통화 목록
CREATE TABLE supported_currency (
  code       TEXT PRIMARY KEY,   -- 예: KRW
  name_ko    TEXT,               -- 한국어 표시명(도움말용, 수동 매핑)
  name_en    TEXT,               -- API 원문 표시명
  updated_at TEXT NOT NULL
);
```

`historical_rate` 테이블은 4.2(/히스토리)와 4.1(/차트) 기능이 함께 사용하며, 시계열 조회 시 날짜별로 행을 upsert하는 방식으로 재사용한다.

### 3.4 스케줄링

- node-cron으로 1일 1회(예: 매일 17:00 KST, ECB 갱신 이후 시점) 주요 통화쌍(KRW 기준 상위 조회 통화)의 최신 환율을 미리 갱신하여 캐시를 예열(pre-warm)한다.
- 사용자가 아직 조회하지 않은 통화쌍은 최초 요청 시점에만 API를 호출하는 지연 캐싱(lazy caching) 방식을 병행한다.

## 4. 보조 데이터 소스: 한국수출입은행 Open API (선택, MVP 이후)

### 4.1 개요

원화(KRW) 기준 공식 매매기준율이 필요한 경우 보조 소스로 검토한다. 공공데이터포털을 통해 인증키(authkey) 신청이 필요하며, 무료지만 일일 호출 제한(1,000회/일 수준)이 있다.

### 4.2 요청 형식

```
GET https://www.koreaexim.go.kr/site/program/financial/exchangeJSON
    ?authkey={발급받은 인증키}
    &searchdate={YYYYMMDD}
    &data=AP01
```

### 4.3 주요 응답 필드

| 필드 | 의미 |
|---|---|
| result | 조회 결과 코드 |
| cur_unit | 통화 코드 |
| cur_nm | 통화명(국가) |
| ttb | 전신환 매입율 (송금 받을 때) |
| tts | 전신환 매도율 (송금 보낼 때) |
| deal_bas_r | 매매기준율 |
| bkpr | 장부가격 |

### 4.4 도입 시 고려사항

- 1일 1회(영업일 매매기준율 고시) 갱신이므로 Frankfurter보다 실시간성은 낮음 — "한국수출입은행 고시 기준" 배지를 별도로 표기해 데이터 출처 혼동 방지
- 도입 시 historical_rate류 테이블에 출처 컬럼(`source: 'frankfurter' | 'koreaexim'`)을 추가하는 스키마 변경 필요
- MVP 단계에서는 연동하지 않고, Frankfurter 단일 소스로 P1 기능을 완성한 뒤 필요성이 확인되면 별도 이슈로 진행

## 5. 보안 및 환경변수

| 변수명(예시) | 용도 |
|---|---|
| `DISCORD_BOT_TOKEN` | 디스코드 봇 토큰 |
| `DISCORD_CLIENT_ID` | 슬래시 커맨드 등록용 애플리케이션 ID |
| `KOREAEXIM_API_KEY` | (선택, 4장 도입 시) 한국수출입은행 인증키 |
| `DB_PATH` | SQLite 파일 경로 |

Frankfurter API는 인증키가 필요 없으므로 관련 환경변수가 없다. 모든 키는 `.env`로 관리하며 저장소에 커밋하지 않는다(요구사항 정의서 8장 보안 항목).

## 6. 향후 확인 필요 사항

- Frankfurter v2 정식 엔드포인트/파라미터는 실제 구현 착수 시 공식 문서(frankfurter.dev)로 재검증
- Frankfurter의 실질적인 rate limit 수치(문서상 "quota 없음, 남용 방지용 제한만 존재")를 프로덕션 트래픽 기준으로 별도 확인

## 7. 개정 이력

| 버전 | 일자 | 내용 |
|---|---|---|
| v0.1 | 2026-08-21 | 최초 작성 |
