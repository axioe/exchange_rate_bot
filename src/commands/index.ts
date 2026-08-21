import { convertCommand } from './convert.js';
import { exchangeRateCommand } from './exchange-rate.js';
import { helpCommand } from './help.js';
import type { BotCommand } from './types.js';

/**
 * 커맨드 레지스트리. /차트, /히스토리(P2) 커맨드는 이후 작업 브랜치에서 이 배열에 추가한다.
 */
export const commands: BotCommand[] = [exchangeRateCommand, convertCommand, helpCommand];
