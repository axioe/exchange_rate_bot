import { chartCommand } from './chart.js';
import { convertCommand } from './convert.js';
import { exchangeRateCommand } from './exchange-rate.js';
import { helpCommand } from './help.js';
import { historyCommand } from './history.js';
import type { BotCommand } from './types.js';

export const commands: BotCommand[] = [
  exchangeRateCommand,
  convertCommand,
  helpCommand,
  chartCommand,
  historyCommand,
];
