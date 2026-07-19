/**
 * 配置读取工具
 * @module utils/config
 */

import fs from 'fs';
import path from 'path';

let cachedConfig: Record<string, unknown> | null = null;

/**
 * 读取并合并配置（config.json + 环境变量）
 */
export function loadConfig(): Record<string, unknown> {
  if (cachedConfig) return cachedConfig;

  const configPath = path.resolve(process.cwd(), 'config.json');
  let fileConfig: Record<string, unknown> = {};

  if (fs.existsSync(configPath)) {
    try {
      fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch (e) {
      console.error('[Config] 读取 config.json 失败:', e);
    }
  }

  // 环境变量覆盖文件配置
  const envOverrides: Record<string, unknown> = {};
  if (process.env.LLM_PROVIDER) envOverrides['model'] = { ...(fileConfig.model as object || {}), provider: process.env.LLM_PROVIDER };
  if (process.env.LLM_MODEL) envOverrides['model'] = { ...(fileConfig.model as object || {}), model: process.env.LLM_MODEL };
  if (process.env.FEISHU_APP_ID) envOverrides['feishu'] = { ...(fileConfig.feishu as object || {}), appId: process.env.FEISHU_APP_ID };
  if (process.env.FEISHU_WEBHOOK_URL) envOverrides['feishu'] = { ...(fileConfig.feishu as object || {}), webhookUrl: process.env.FEISHU_WEBHOOK_URL };
  if (process.env.IMAP_HOST) envOverrides['email'] = { ...(fileConfig.email as object || {}), imapHost: process.env.IMAP_HOST };
  if (process.env.IMAP_USER) envOverrides['email'] = { ...(fileConfig.email as object || {}), imapUser: process.env.IMAP_USER };

  cachedConfig = {
    ...fileConfig,
    ...envOverrides
  };

  return cachedConfig;
}

/**
 * 获取指定路径的配置值
 */
export function getConfig<T>(keyPath: string, defaultValue?: T): T {
  const config = loadConfig();
  const keys = keyPath.split('.');
  let value: unknown = config;

  for (const key of keys) {
    if (value && typeof value === 'object' && key in value) {
      value = (value as Record<string, unknown>)[key];
    } else {
      if (defaultValue !== undefined) return defaultValue;
      throw new Error(`配置项不存在: ${keyPath}`);
    }
  }

  return value as T;
}

/**
 * 清除配置缓存（用于热重载）
 */
export function clearConfigCache(): void {
  cachedConfig = null;
}
