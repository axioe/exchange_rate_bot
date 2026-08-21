import type { BotCommand } from './types.js';

/**
 * 커맨드 레지스트리. /환율, /변환, /도움말(P1), /차트, /히스토리(P2) 커맨드는
 * 이후 작업 브랜치에서 이 배열에 추가한다.
 */
export const commands: BotCommand[] = [];
