# 디스코드 환율 정보 봇

디스코드 슬래시 커맨드로 실시간 환율 조회, 통화 변환, 환율 차트/히스토리를 확인할 수 있는 개인용 봇입니다.

## 기술 스택

- **런타임**: Node.js 20+ / TypeScript
- **봇 라이브러리**: [discord.js](https://discord.js.org/) v14
- **데이터 저장**: SQLite ([better-sqlite3](https://github.com/WiseLibs/better-sqlite3))
- **환율 데이터**: [Frankfurter API](https://frankfurter.dev/) (무료, 인증 불필요, ECB 기준)
- **스케줄링**: node-cron
- **차트 생성**: chart.js + chartjs-node-canvas

## 문서

상세 기획/설계 문서는 [`docs/`](./docs) 폴더를 참고하세요.

| 문서 | 내용 |
|---|---|
| [01_requirements_overview.md](./docs/01_requirements_overview.md) | 요구사항 정의서 (개요) — 배경, 기술 스택 추천, 핵심 기능, 아키텍처 |
| [02_feature_spec.md](./docs/02_feature_spec.md) | 상세 기능 명세서 — 기능별 입력/처리 흐름/출력/예외 |
| [03_api_integration_design.md](./docs/03_api_integration_design.md) | API 연동 설계서 — Frankfurter 연동, 캐싱 전략, DB 스키마 |
| [04_command_spec.md](./docs/04_command_spec.md) | 커맨드 스펙 문서 — 명령어별 옵션/응답/오류 메시지 확정본 |

## 지원 명령어

| 명령어 | 설명 | 우선순위 |
|---|---|---|
| `/환율` | 두 통화 간 현재 환율 조회 | P1 |
| `/변환` | 금액을 입력하면 환산 금액 계산 | P1 |
| `/도움말` | 지원 통화 및 명령어 안내 | P1 |
| `/차트` | 기간별 환율 추이 그래프 제공 | P2 |
| `/히스토리` | 특정 과거 날짜의 환율 조회 | P2 |

## 시작하기

### 1. 의존성 설치

```bash
npm install
```

### 2. 환경변수 설정

`.env.example`을 복사해 `.env`를 만들고 값을 채워주세요.

```bash
cp .env.example .env
```

| 변수 | 설명 |
|---|---|
| `DISCORD_BOT_TOKEN` | [Discord Developer Portal](https://discord.com/developers/applications)에서 발급받은 봇 토큰 |
| `DISCORD_CLIENT_ID` | 봇의 애플리케이션(클라이언트) ID |
| `DISCORD_GUILD_ID` | (선택) 개발 중 특정 서버에만 즉시 커맨드를 반영하고 싶을 때 |
| `DB_PATH` | SQLite 파일 경로 (기본값: `./data/exchange-rate-bot.sqlite`) |
| `KOREAEXIM_API_KEY` | (선택, MVP 이후) 한국수출입은행 Open API 인증키 |

`.env` 파일은 `.gitignore`에 포함되어 있어 저장소에 커밋되지 않습니다.

### 3. 슬래시 커맨드 등록

```bash
npm run deploy-commands
```

### 4. 개발 모드 실행

```bash
npm run dev
```

### 5. 빌드 및 실행

```bash
npm run build
npm start
```

## 프로젝트 구조

```
src/
  api/          # 외부 환율 API 어댑터 (Frankfurter 등)
  cache/        # 메모리 + SQLite 캐시 레이어
  commands/     # 슬래시 커맨드 핸들러
  db/           # SQLite 스키마 및 쿼리
  scheduler/    # node-cron 예열 작업
  utils/        # 공통 임베드/에러/포맷 유틸
  index.ts      # 봇 엔트리 포인트
  deploy-commands.ts  # 슬래시 커맨드 등록 스크립트
docs/           # 기획/설계 문서
```

## 참고 사항

본 봇이 제공하는 환율 정보는 참고용이며, 실제 금융 거래 시 적용 환율은 반드시 금융기관 고시 환율을 별도로 확인해야 합니다.
