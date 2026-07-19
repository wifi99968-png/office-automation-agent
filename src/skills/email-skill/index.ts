/**
 * 邮件Skill - 邮件收取、分类与关键信息提取
 * @module skills/email-skill
 */

import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { callLLMJSON } from '../../utils/llm';
import * as logger from '../../utils/logger';
import { getDb } from '../../db';
import type { EmailMessage, EmailAnalysisResult } from './types';

const MODULE = 'EmailSkill';

/**
 * 连接IMAP服务器收取未读邮件
 */
export async function fetchEmails(config: {
  host: string;
  port: number;
  user: string;
  password: string;
}): Promise<EmailMessage[]> {
  logger.info(MODULE, `开始收取邮件: ${config.user}`);

  return new Promise((resolve, reject) => {
    const imap = new Imap({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      tls: true,
      tlsOptions: { rejectUnauthorized: false }
    });

    const emails: EmailMessage[] = [];

    imap.once('ready', () => {
      imap.openBox('INBOX', false, (err, box) => {
        if (err) {
          imap.end();
          return reject(new Error(`打开收件箱失败: ${err.message}`));
        }

        // 搜索未读邮件
        imap.search(['UNSEEN'], (err, results) => {
          if (err) {
            imap.end();
            return reject(new Error(`搜索邮件失败: ${err.message}`));
          }

          if (results.length === 0) {
            logger.info(MODULE, '没有新邮件');
            imap.end();
            return resolve([]);
          }

          logger.info(MODULE, `发现 ${results.length} 封未读邮件`);

          const fetch = imap.fetch(results, { bodies: '', markSeen: false });

          fetch.on('message', (msg, seqno) => {
            let body = '';
            msg.on('body', (stream) => {
              stream.on('data', (chunk) => {
                body += chunk.toString('utf8');
              });
            });

            msg.once('end', async () => {
              try {
                const parsed = await simpleParser(body);
                emails.push({
                  id: parsed.messageId || `email-${seqno}`,
                  from: parsed.from?.text || '',
                  to: parsed.to?.value.map(v => v.address || '').filter(Boolean) || [],
                  subject: parsed.subject || '',
                  body: parsed.text || '',
                  html: parsed.html || undefined,
                  date: parsed.date || new Date()
                });
              } catch (e) {
                logger.warn(MODULE, `解析邮件 ${seqno} 失败: ${(e as Error).message}`);
              }
            });
          });

          fetch.once('error', (err) => {
            logger.error(MODULE, `收取邮件出错: ${err.message}`);
          });

          fetch.once('end', () => {
            logger.info(MODULE, `收取完成，共 ${emails.length} 封`);
            imap.end();
            resolve(emails);
          });
        });
      });
    });

    imap.once('error', (err) => {
      reject(new Error(`IMAP连接失败: ${err.message}`));
    });

    imap.connect();
  });
}

/**
 * 使用LLM分析邮件内容
 */
export async function analyzeEmail(email: EmailMessage): Promise<EmailAnalysisResult> {
  logger.info(MODULE, `分析邮件: ${email.subject}`);

  const systemPrompt = `你是一名专业的邮件分析助手。请分析用户提供的邮件内容，输出JSON格式结果。

输出字段说明：
- category: 邮件分类，可选值 "task"(任务类) / "meeting"(会议类) / "notice"(通知类) / "general"(一般邮件) / "spam"(垃圾邮件)
- priority: 优先级，可选值 "high" / "medium" / "low"
- keyInfo: 关键信息对象
  - time: 邮件中提到的时间（如"2026-07-20 14:00"），没有则填null
  - location: 地点，没有则填null
  - tasks: 邮件中提到的任务列表（字符串数组）
  - deadline: 截止日期，没有则填null
- summary: 邮件摘要（100字以内）

注意：必须严格输出JSON，不要包含markdown代码块标记。`;

  const userContent = `发件人: ${email.from}\n主题: ${email.subject}\n内容:\n${email.body?.substring(0, 3000) || ''}`;

  const result = await callLLMJSON<EmailAnalysisResult>([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userContent }
  ]);

  // 保存到数据库
  try {
    const db = await getDb();
    await db.run(
      `INSERT OR REPLACE INTO emails (id, sender, subject, category, priority, summary, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [email.id, email.from, email.subject, result.category, result.priority, result.summary, email.date.toISOString()]
    );
  } catch (e) {
    logger.warn(MODULE, `保存邮件记录失败: ${(e as Error).message}`);
  }

  logger.info(MODULE, `分析完成: category=${result.category}, priority=${result.priority}`);
  return result;
}

/**
 * 生成邮件回复草稿
 */
export async function generateReply(email: EmailMessage, analysis: EmailAnalysisResult): Promise<string> {
  logger.info(MODULE, `生成回复草稿: ${email.subject}`);

  const systemPrompt = `你是一名专业的商务邮件回复助手。请根据原邮件内容和分析结果，生成一封礼貌、简洁、专业的中文回复草稿。

要求：
1. 回复要针对邮件的核心诉求
2. 如果是任务类邮件，确认收到并说明处理计划
3. 如果是会议类邮件，确认时间地点或提出调整
4. 语气友好专业，避免过于生硬
5. 控制在150字以内`;

  const userContent = `原邮件:\n发件人: ${email.from}\n主题: ${email.subject}\n内容: ${email.body?.substring(0, 2000) || ''}\n\n分析结果:\n分类: ${analysis.category}\n关键信息: ${JSON.stringify(analysis.keyInfo)}\n摘要: ${analysis.summary}`;

  const { content } = await callLLMJSON<{ reply: string }>([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userContent + '\n\n请输出JSON格式: { "reply": "回复内容" }' }
  ]);

  return content;
}

/**
 * 主入口：收取并处理邮件
 */
export async function processEmails(): Promise<EmailAnalysisResult[]> {
  const config = {
    host: process.env.IMAP_HOST || '',
    port: Number(process.env.IMAP_PORT) || 993,
    user: process.env.IMAP_USER || '',
    password: process.env.IMAP_PASS || ''
  };

  if (!config.host || !config.user || !config.password) {
    throw new Error('邮件配置不完整，请检查 IMAP_HOST / IMAP_USER / IMAP_PASS 环境变量');
  }

  const emails = await fetchEmails(config);
  const results: EmailAnalysisResult[] = [];

  for (const email of emails) {
    try {
      const analysis = await analyzeEmail(email);
      results.push(analysis);

      if (analysis.category === 'task' && analysis.keyInfo.tasks.length > 0) {
        logger.info(MODULE, `检测到任务邮件，任务数: ${analysis.keyInfo.tasks.length}`);
      }
    } catch (e) {
      logger.error(MODULE, `处理邮件失败 [${email.subject}]: ${(e as Error).message}`);
    }
  }

  return results;
}
