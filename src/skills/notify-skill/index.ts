/**
 * 通知Skill - 飞书/钉钉消息推送
 * @module skills/notify-skill
 */

import axios from 'axios';
import * as logger from '../../utils/logger';

const MODULE = 'NotifySkill';

export interface FeishuMessage {
  msg_type: 'text' | 'markdown' | 'interactive';
  content: Record<string, unknown>;
}

/**
 * 发送飞书文本消息
 */
export async function sendFeishuText(webhookUrl: string, text: string): Promise<void> {
  logger.info(MODULE, '发送飞书文本消息');

  const message: FeishuMessage = {
    msg_type: 'text',
    content: { text }
  };

  try {
    const response = await axios.post(webhookUrl, message, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });

    if (response.data?.code !== 0 && response.data?.code !== undefined) {
      throw new Error(`飞书API返回错误: ${JSON.stringify(response.data)}`);
    }

    logger.info(MODULE, '飞书消息发送成功');
  } catch (error) {
    logger.error(MODULE, `发送飞书消息失败: ${(error as Error).message}`);
    throw new Error(`消息发送失败: ${(error as Error).message}`);
  }
}

/**
 * 发送飞书Markdown消息
 */
export async function sendFeishuMarkdown(
  webhookUrl: string,
  title: string,
  markdown: string
): Promise<void> {
  logger.info(MODULE, `发送飞书Markdown消息: ${title}`);

  const message = {
    msg_type: 'interactive',
    card: {
      config: { wide_screen_mode: true },
      header: {
        template: 'blue',
        title: { tag: 'plain_text', content: title }
      },
      elements: [
        { tag: 'div', text: { tag: 'lark_md', content: markdown } }
      ]
    }
  };

  try {
    const response = await axios.post(webhookUrl, message, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });

    if (response.data?.code !== 0 && response.data?.code !== undefined) {
      throw new Error(`飞书API返回错误: ${JSON.stringify(response.data)}`);
    }

    logger.info(MODULE, '飞书Markdown发送成功');
  } catch (error) {
    logger.error(MODULE, `发送飞书Markdown失败: ${(error as Error).message}`);
    throw new Error(`Markdown发送失败: ${(error as Error).message}`);
  }
}

/**
 * 发送通知（自动选择格式）
 */
export async function sendNotification(
  title: string,
  content: string,
  options: { isMarkdown?: boolean; webhookUrl?: string } = {}
): Promise<void> {
  const webhookUrl = options.webhookUrl || process.env.FEISHU_WEBHOOK_URL || '';
  if (!webhookUrl) {
    throw new Error('未配置飞书Webhook地址，请设置环境变量 FEISHU_WEBHOOK_URL');
  }

  if (options.isMarkdown) {
    await sendFeishuMarkdown(webhookUrl, title, content);
  } else {
    const fullText = `【${title}】\n${content}`;
    await sendFeishuText(webhookUrl, fullText);
  }
}

/**
 * 发送邮件处理结果通知
 */
export async function notifyEmailResult(
  subject: string,
  category: string,
  priority: string,
  summary: string,
  keyInfo: { tasks?: string[]; deadline?: string | null }
): Promise<void> {
  const title = `📧 新邮件处理完成`;
  const md = `**主题：** ${subject}\n\n` +
    `**分类：** ${category} | **优先级：** ${priority}\n\n` +
    `**摘要：** ${summary}\n\n` +
    (keyInfo.tasks && keyInfo.tasks.length > 0
      ? `**待办任务：**\n${keyInfo.tasks.map(t => `- ${t}`).join('\n')}\n\n`
      : '') +
    (keyInfo.deadline ? `**截止日期：** ${keyInfo.deadline}` : '');

  await sendNotification(title, md, { isMarkdown: true });
}

/**
 * 发送会议纪要通知
 */
export async function notifyMinutesResult(
  minutesTitle: string,
  actionItems: Array<{ task: string; assignee: string; deadline: string | null }>
): Promise<void> {
  const title = `📝 会议纪要已生成`;
  let md = `**会议：** ${minutesTitle}\n\n`;

  if (actionItems.length > 0) {
    md += `**行动项：**\n\n`;
    md += `| 任务 | 负责人 | 截止日期 |\n`;
    md += `|------|--------|----------|\n`;
    actionItems.forEach(item => {
      md += `| ${item.task} | ${item.assignee} | ${item.deadline || '-'} |\n`;
    });
  } else {
    md += `本次暂无行动项。`;
  }

  await sendNotification(title, md, { isMarkdown: true });
}

/**
 * 发送任务分配通知
 */
export async function notifyTaskAssigned(
  taskTitle: string,
  assigneeName: string,
  deadline: string | null
): Promise<void> {
  const title = `📌 新任务分配`;
  const md = `**任务：** ${taskTitle}\n\n` +
    `**负责人：** ${assigneeName}\n\n` +
    (deadline ? `**截止日期：** ${deadline}` : '');

  await sendNotification(title, md, { isMarkdown: true });
}
