/**
 * 企业办公自动化系统 - 主入口
 * 协调各Agent完成邮件处理、纪要生成、任务分配和通知推送
 */

import * as dotenv from 'dotenv';
dotenv.config();

import { initDatabase, closeDb } from './db';
import * as logger from './utils/logger';
import { processEmails } from './skills/email-skill';
import { generateMinutes, formatMinutesToMarkdown } from './skills/minutes-skill';
import { createTasksFromActionItems, listTasks, getMemberLoadStats } from './skills/assign-skill';
import { notifyEmailResult, notifyMinutesResult, notifyTaskAssigned } from './skills/notify-skill';

const MODULE = 'Main';

/**
 * 处理邮件流程
 */
export async function handleEmailProcessing(): Promise<void> {
  logger.info(MODULE, '========== 开始邮件处理流程 ==========');
  try {
    const results = await processEmails();
    logger.info(MODULE, `邮件处理完成，共 ${results.length} 封`);

    for (const result of results) {
      // 发送通知
      try {
        await notifyEmailResult(
          result.summary.substring(0, 50),
          result.category,
          result.priority,
          result.summary,
          { tasks: result.keyInfo.tasks, deadline: result.keyInfo.deadline }
        );
      } catch (e) {
        logger.warn(MODULE, `邮件通知发送失败: ${(e as Error).message}`);
      }
    }
  } catch (e) {
    logger.error(MODULE, `邮件处理流程失败: ${(e as Error).message}`);
  }
}

/**
 * 处理会议纪要流程
 * @param rawText 会议文字记录
 */
export async function handleMinutesProcessing(rawText: string): Promise<string> {
  logger.info(MODULE, '========== 开始纪要处理流程 ==========');
  try {
    // 生成结构化纪要
    const minutes = await generateMinutes(rawText);
    const markdown = formatMinutesToMarkdown(minutes);

    // 从行动项创建任务
    if (minutes.actionItems.length > 0) {
      logger.info(MODULE, `从纪要提取 ${minutes.actionItems.length} 个行动项，开始创建任务`);
      const tasks = await createTasksFromActionItems(minutes.actionItems, `会议纪要-${minutes.title}`);

      // 发送任务分配通知
      for (const task of tasks) {
        try {
          await notifyTaskAssigned(task.title, task.assignee, task.deadline);
        } catch (e) {
          logger.warn(MODULE, `任务通知发送失败: ${(e as Error).message}`);
        }
      }
    }

    // 发送纪要通知
    try {
      await notifyMinutesResult(minutes.title, minutes.actionItems);
    } catch (e) {
      logger.warn(MODULE, `纪要通知发送失败: ${(e as Error).message}`);
    }

    logger.info(MODULE, '纪要处理流程完成');
    return markdown;
  } catch (e) {
    logger.error(MODULE, `纪要处理流程失败: ${(e as Error).message}`);
    throw e;
  }
}

/**
 * 查询任务状态
 */
export async function handleTaskQuery(assignee?: string): Promise<void> {
  logger.info(MODULE, '========== 查询任务状态 ==========');
  const tasks = await listTasks(assignee ? { assignee } : undefined);
  const stats = await getMemberLoadStats();

  console.log('\n【任务列表】');
  if (tasks.length === 0) {
    console.log('暂无任务');
  } else {
    tasks.forEach(t => {
      console.log(`[${t.status}] ${t.title} | 负责人:${t.assignee} | 截止:${t.deadline || '无'}`);
    });
  }

  console.log('\n【成员负载】');
  stats.forEach(s => {
    console.log(`${s.name}: 待办${s.pending} | 进行中${s.inProgress} | 已完成${s.done}`);
  });
}

/**
 * CLI 主程序
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  // 初始化数据库
  await initDatabase();

  try {
    switch (command) {
      case 'email':
        await handleEmailProcessing();
        break;

      case 'minutes':
        // 从文件或参数读取会议记录
        const text = args[1] || (process.stdin.isTTY ? '' : await readStdin());
        if (!text) {
          console.log('用法: tsx src/index.ts minutes "会议记录文字内容"');
          console.log('或: cat meeting.txt | tsx src/index.ts minutes');
          process.exit(1);
        }
        const md = await handleMinutesProcessing(text);
        console.log('\n【生成纪要】\n');
        console.log(md);
        break;

      case 'tasks':
        await handleTaskQuery(args[1]);
        break;

      case 'help':
      default:
        console.log(`
企业办公自动化系统

用法:
  tsx src/index.ts email              收取并处理邮件
  tsx src/index.ts minutes <text>     从文字记录生成会议纪要
  tsx src/index.ts tasks [assignee]   查询任务列表
  tsx src/index.ts help               显示帮助

环境变量:
  LLM_API_KEY         大模型API Key
  FEISHU_WEBHOOK_URL  飞书机器人Webhook地址
  IMAP_HOST/IMAP_USER/IMAP_PASS  邮件配置
`);
    }
  } finally {
    await closeDb();
  }
}

function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.on('data', chunk => data += chunk);
    process.stdin.on('end', () => resolve(data.trim()));
  });
}

// 启动
main().catch(e => {
  logger.error(MODULE, `程序异常: ${e.message}`);
  process.exit(1);
});
