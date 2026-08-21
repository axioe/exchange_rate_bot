-- 통화쌍별 최신 환율 캐시 (03_api_integration_design.md 3.3절)
CREATE TABLE IF NOT EXISTS latest_rate_cache (
  base_currency   TEXT NOT NULL,
  quote_currency  TEXT NOT NULL,
  rate            REAL NOT NULL,
  fetched_at      TEXT NOT NULL,   -- ISO8601, API 호출 시각
  rate_date       TEXT NOT NULL,   -- API가 반환한 기준일
  PRIMARY KEY (base_currency, quote_currency)
);

-- 특정 날짜 환율 (영구 캐시) — /히스토리, /차트 공용
CREATE TABLE IF NOT EXISTS historical_rate (
  base_currency   TEXT NOT NULL,
  quote_currency  TEXT NOT NULL,
  rate_date       TEXT NOT NULL,   -- YYYY-MM-DD
  rate            REAL NOT NULL,
  fetched_at      TEXT NOT NULL,
  PRIMARY KEY (base_currency, quote_currency, rate_date)
);

CREATE INDEX IF NOT EXISTS idx_historical_rate_lookup
  ON historical_rate (base_currency, quote_currency, rate_date);

-- 지원 통화 목록
CREATE TABLE IF NOT EXISTS supported_currency (
  code       TEXT PRIMARY KEY,   -- 예: KRW
  name_ko    TEXT,               -- 한국어 표시명(도움말용, 수동 매핑)
  name_en    TEXT NOT NULL,      -- API 원문 표시명
  updated_at TEXT NOT NULL
);
