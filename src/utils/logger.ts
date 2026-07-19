/**
 * 日志工具 - 统一输出格式
 * @module utils/logger
 */

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

const currentLevel = process.env.LOG_LEVEL
  ? LogLevel[process.env.LOG_LEVEL as keyof typeof LogLevel] ?? LogLevel.INFO
  : LogLevel.INFO;

function timestamp(): string {
  return new Date().toISOString().replace('T', ' ').substring(0, 19);
}

export function debug(module: string, message: string, ...args: unknown[]): void {
  if (currentLevel <= LogLevel.DEBUG) {
    console.log(`[${timestamp()}] [DEBUG] [${module}] ${message}`, ...args);
  }
}

export function info(module: string, message: string, ...args: unknown[]): void {
  if (currentLevel <= LogLevel.INFO) {
    console.log(`[${timestamp()}] [INFO] [${module}] ${message}`, ...args);
  }
}

export function warn(module: string, message: string, ...args: unknown[]): void {
  if (currentLevel <= LogLevel.WARN) {
    console.warn(`[${timestamp()}] [WARN] [${module}] ${message}`, ...args);
  }
}

export function error(module: string, message: string, ...args: unknown[]): void {
  if (currentLevel <= LogLevel.ERROR) {
    console.error(`[${timestamp()}] [ERROR] [${module}] ${message}`, ...args);
  }
}
