import Database from 'better-sqlite3';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

let dbInstance: Database.Database | null = null;

/**
 * 프로세스 전체에서 공유하는 단일 SQLite 커넥션을 반환한다.
 * 최초 호출 시 DB_PATH의 상위 디렉터리를 만들고 schema.sql을 적용한다.
 */
export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  const dbPath = process.env.DB_PATH ?? './data/exchange-rate-bot.sqlite';
  const dbDir = dirname(dbPath);
  if (dbDir && dbDir !== '.' && !existsSync(dbDir)) {
    mkdirSync(dbDir, { recursive: true });
  }

  dbInstance = new Database(dbPath);
  dbInstance.pragma('journal_mode = WAL');
  dbInstance.pragma('foreign_keys = ON');

  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
  dbInstance.exec(schema);

  return dbInstance;
}

/** 테스트/종료 시 커넥션을 닫는다. */
export function closeDb(): void {
  dbInstance?.close();
  dbInstance = null;
}
