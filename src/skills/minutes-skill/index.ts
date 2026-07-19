/**
 * 纪要Skill - 会议纪要生成与行动项提取
 * @module skills/minutes-skill
 */

import { callLLMJSON } from '../../utils/llm';
import * as logger from '../../utils/logger';
import { getDb } from '../../db';

export interface MinutesResult {
  title: string;
  date: string;
  attendees: string[];
  topics: Array<{
    title: string;
    discussion: string;
    conclusion: string;
  }>;
  actionItems: Array<{
    task: string;
    assignee: string;
    deadline: string | null;
    status: 'pending' | 'done';
  }>;
}

const MODULE = 'MinutesSkill';

/**
 * 从会议文字记录生成结构化纪要
 */
export async function generateMinutes(rawText: string): Promise<MinutesResult> {
  logger.info(MODULE, '开始生成会议纪要');

  const systemPrompt = `你是一名专业的会议纪要整理助手。请将用户提供的会议记录整理为结构化纪要，严格输出JSON格式。

输出字段说明：
- title: 会议标题（根据内容推断）
- date: 会议日期（格式 YYYY-MM-DD，从内容中提取，没有则填今天）
- attendees: 参会人列表（从内容中提取姓名）
- topics: 议题列表
  - title: 议题标题
  - discussion: 讨论要点摘要
  - conclusion: 该议题的结论或决议
- actionItems: 行动项列表
  - task: 具体任务描述
  - assignee: 负责人姓名（从内容中提取，不确定则填"待分配"）
  - deadline: 截止日期（格式 YYYY-MM-DD，没有则填null）
  - status: 状态，固定填 "pending"

注意：
1. 必须严格输出JSON，不要包含markdown代码块标记
2. 如果内容明显不是会议记录，返回合理的默认结构
3. 摘要要简洁，每点不超过50字`;

  const result = await callLLMJSON<MinutesResult>([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `会议记录内容:\n${rawText.substring(0, 5000)}` }
  ]);

  // 保存到数据库
  try {
    const db = await getDb();
    await db.run(
      `INSERT INTO minutes (id, title, date, attendees, content, action_items, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        `minutes-${Date.now()}`,
        result.title,
        result.date,
        JSON.stringify(result.attendees),
        rawText.substring(0, 2000),
        JSON.stringify(result.actionItems),
        new Date().toISOString()
      ]
    );
  } catch (e) {
    logger.warn(MODULE, `保存纪要失败: ${(e as Error).message}`);
  }

  logger.info(MODULE, `纪要生成完成，提取 ${result.actionItems.length} 个行动项`);
  return result;
}

/**
 * 格式化纪要为Markdown
 */
export function formatMinutesToMarkdown(minutes: MinutesResult): string {
  let md = `# ${minutes.title}\n\n`;
  md += `**日期：** ${minutes.date}\n\n`;
  md += `**参会人：** ${minutes.attendees.join('、') || '未记录'}\n\n`;
  md += `---\n\n`;

  md += `## 议题\n\n`;
  for (const topic of minutes.topics) {
    md += `### ${topic.title}\n\n`;
    md += `**讨论：** ${topic.discussion}\n\n`;
    md += `**结论：** ${topic.conclusion}\n\n`;
  }

  if (minutes.actionItems.length > 0) {
    md += `## 行动项\n\n`;
    md += `| 序号 | 任务 | 负责人 | 截止日期 | 状态 |\n`;
    md += `|------|------|--------|----------|------|\n`;
    minutes.actionItems.forEach((item, idx) => {
      md += `| ${idx + 1} | ${item.task} | ${item.assignee} | ${item.deadline || '-'} | 待办 |\n`;
    });
  }

  return md;
}
