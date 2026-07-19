/**
 * 数据库模块 - SQLite3封装
 * @module db
 */

import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';

let dbInstance: Database<sqlite3.Database, sqlite3.Statement> | null = null;

/**
 * 获取数据库连接（单例）
 */
export async function getDb(): Promise<Database<sqlite3.Database, sqlite3.Statement>> {
  if (!dbInstance) {
    dbInstance = await open({
      filename: process.env.DB_PATH || './data/office_automation.db',
      driver: sqlite3.Database
    });
    console.log('[DB] 数据库连接已建立');
  }
  return dbInstance;
}

/**
 * 初始化数据库表结构
 */
export async function initDatabase(): Promise<void> {
  const db = await getDb();

  // 任务表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      assignee TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      priority TEXT DEFAULT 'medium',
      deadline TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      source TEXT
    )
  `);

  // 团队成员表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT,
      current_load INTEGER DEFAULT 0
    )
  `);

  // 邮件记录表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS emails (
      id TEXT PRIMARY KEY,
      sender TEXT,
      subject TEXT,
      category TEXT,
      priority TEXT,
      summary TEXT,
      received_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 会议纪要表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS minutes (
      id TEXT PRIMARY KEY,
      title TEXT,
      date TEXT,
      attendees TEXT,
      content TEXT,
      action_items TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 插入默认团队成员（如果不存在）
  const defaultMembers = [
    { id: 'user001', name: '张三', role: '开发', current_load: 0 },
    { id: 'user002', name: '李四', role: '测试', current_load: 0 },
    { id: 'user003', name: '王五', role: '产品', current_load: 0 }
  ];

  for (const member of defaultMembers) {
    await db.run(
      `INSERT OR IGNORE INTO team_members (id, name, role, current_load) VALUES (?, ?, ?, ?)`,
      [member.id, member.name, member.role, member.current_load]
    );
  }

  console.log('[DB] 数据库表初始化完成');
}

/**
 * 关闭数据库连接
 */
export async function closeDb(): Promise<void> {
  if (dbInstance) {
    await dbInstance.close();
    dbInstance = null;
    console.log('[DB] 数据库连接已关闭');
  }
}

// 兼容之前import { db }的代码
export const db = {
  get: getDb,
  init: initDatabase,
  close: closeDb
};
