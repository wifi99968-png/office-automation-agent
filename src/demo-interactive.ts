/**
 * 企业办公自动化系统 - 交互式路演演示
 *
 * 适合边讲解边演示：每到关键节点自动暂停，按回车继续
 * 运行: npx tsx src/demo-interactive.ts
 */

const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m',
  blue: '\x1b[34m', magenta: '\x1b[35m', cyan: '\x1b[36m',
};

function logAgent(name: string, action: string, detail?: string) {
  const colors: Record<string, string> = { EmailAgent: C.cyan, MinutesAgent: C.magenta, AssignAgent: C.yellow, NotifyAgent: C.blue, Orchestrator: C.red };
  const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  console.log(`${C.dim}${time}${C.reset} ${colors[name] || C.white}[${name}]${C.reset} ${C.bold}${action}${C.reset}`);
  if (detail) console.log(`  ${C.dim}> ${detail}${C.reset}`);
}

function logMsg(from: string, to: string, action: string) {
  const colors: Record<string, string> = { EmailAgent: C.cyan, MinutesAgent: C.magenta, AssignAgent: C.yellow, NotifyAgent: C.blue, Orchestrator: C.red };
  console.log(`  ${C.yellow}✉${C.reset}  ${colors[from] || C.white}${from}${C.reset} ${C.yellow}→${C.reset} ${colors[to] || C.white}${to}${C.reset}  ${C.bold}${action}${C.reset}`);
}

function banner(text: string, color = C.cyan) {
  console.log(`\n${color}${C.bold}╔══════════════════════════════════════════════════════════════════╗${C.reset}`);
  console.log(`${color}${C.bold}║${C.reset}  ${text.padEnd(62)}${color}${C.bold}║${C.reset}`);
  console.log(`${color}${C.bold}╚══════════════════════════════════════════════════════════════════╝${C.reset}\n`);
}

function divider() {
  console.log(C.dim + '─'.repeat(66) + C.reset);
}

function sleep(ms: number) {
  return new Promise(r => setTimeout(r, ms));
}

function pause(text: string): Promise<void> {
  return new Promise(resolve => {
    console.log(`\n  ${C.yellow}▶ ${text}${C.reset}`);
    console.log(`  ${C.dim}(按回车键继续...)${C.reset}`);
    process.stdin.once('data', () => {
      console.log();
      resolve();
    });
  });
}

async function main() {
  console.clear();
  banner('  企业办公自动化系统 - 交互式路演演示  ', C.cyan);
  console.log(`  ${C.dim}演示者: 申政  |  学号: 202322451102${C.reset}`);
  console.log(`  ${C.dim}系统基于 OpenClaw 多智能体框架，5 个 AI Agent 协同工作${C.reset}\n`);

  await pause('开场介绍：先说明我们要演示的是一个多Agent协同的办公自动化系统');

  banner('  第一步：系统架构说明  ', C.green);
  console.log('  本系统包含 5 个独立的 AI Agent：\n');
  console.log(`    ${C.cyan}[EmailAgent]${C.reset}   收取邮件、AI分类、提取关键信息`);
  console.log(`    ${C.magenta}[MinutesAgent]${C.reset} 解析会议记录、生成结构化纪要`);
  console.log(`    ${C.yellow}[AssignAgent]${C.reset}  智能任务分配、负载均衡`);
  console.log(`    ${C.green}[SummaryAgent]${C.reset} 日报周报汇总（本次演示暂不展开）`);
  console.log(`    ${C.blue}[NotifyAgent]${C.reset}  飞书机器人消息推送\n`);
  console.log(`  ${C.bold}核心特点：${C.reset}Agent 之间不直接调用函数，而是通过${C.yellow}消息总线${C.reset}发送消息协作。`);

  await pause('讲解完架构，现在开始演示第一个场景：邮件自动处理');

  banner('  Stage 1: EmailAgent 处理邮件  ', C.cyan);
  logAgent('Orchestrator', '派发指令', 'EmailAgent.check_email');
  logMsg('Orchestrator', 'EmailAgent', 'check_email');
  await sleep(500);

  logAgent('EmailAgent', '连接 IMAP 服务器', 'imap.qq.com:993');
  await sleep(600);
  logAgent('EmailAgent', '发现 3 封未读邮件');
  await sleep(300);

  console.log(`\n  ${C.bold}这里可以讲解：${C.reset}EmailAgent 自动连接邮箱，发现未读邮件后逐封交给 LLM 分析。\n`);

  const emails = [
    { from: 'boss@company.com', subject: '【紧急】Q3产品上线计划评审会议', priority: 'high', category: '紧急' },
    { from: 'hr@company.com', subject: '关于下周一全员培训的通知', priority: 'low', category: '通知' },
    { from: 'client@partner.com', subject: '合同签署及付款安排', priority: 'high', category: '客户' },
  ];

  for (const email of emails) {
    logAgent('EmailAgent', 'LLM 分析邮件', email.subject);
    await sleep(400);
    logAgent('EmailAgent', '分析结果', `分类=${email.category} 优先级=${email.priority}`);

    if (email.priority === 'high') {
      console.log(`\n  ${C.bold}重点讲解：${C.reset}检测到高优先级邮件，EmailAgent 不会自己处理任务，而是${C.yellow}发消息给 AssignAgent${C.reset}。`);
      logMsg('EmailAgent', 'AssignAgent', 'create_task');
      await sleep(300);
      logAgent('AssignAgent', '收到任务创建请求', email.subject);
      await sleep(300);
      logAgent('AssignAgent', '负载均衡分配', '李四 当前负载最低');
      await sleep(300);
      logAgent('AssignAgent', '任务已创建', `task-xxx -> 李四`);
      logMsg('AssignAgent', 'NotifyAgent', 'notify_task_assigned');
      await sleep(300);
      logAgent('NotifyAgent', '飞书消息发送成功', 'HTTP 200');
    }
    await sleep(200);
  }

  logAgent('EmailAgent', '邮件处理完成', '共 3 封');
  logMsg('EmailAgent', 'Orchestrator', 'email_done');

  await pause('讲解完邮件处理，强调：Agent之间全是消息驱动，不是函数调用');

  banner('  Stage 2: MinutesAgent 处理会议纪要  ', C.magenta);
  logAgent('Orchestrator', '派发指令', 'MinutesAgent.generate_minutes');
  logMsg('Orchestrator', 'MinutesAgent', 'generate_minutes');
  await sleep(500);

  logAgent('MinutesAgent', '接收会议记录', '175 字符');
  await sleep(400);
  logAgent('MinutesAgent', '调用 LLM 提取结构', 'deepseek-chat');
  await sleep(600);
  logAgent('MinutesAgent', '提取完成', '3个议题, 4个行动项');

  console.log(`\n  ${C.bold}这里讲解：${C.reset}MinutesAgent 从会议记录中提取出行动项后，同样不直接操作数据库，`);
  console.log(`  而是给 AssignAgent 发消息，请求创建任务。\n`);

  const actionItems = [
    { task: '用户反馈模块提测', assignee: '张三', deadline: '2024-07-19' },
    { task: '支付接口问题修复', assignee: '李四', deadline: '2024-07-19' },
    { task: '周五冒烟测试安排', assignee: '王五', deadline: '2024-07-20' },
    { task: '上线推广物料准备', assignee: '赵六', deadline: '2024-07-22' },
  ];

  for (const item of actionItems) {
    logMsg('MinutesAgent', 'AssignAgent', 'create_task');
    await sleep(200);
    logAgent('AssignAgent', '按纪要分配', `${item.assignee} | 截止 ${item.deadline}`);
    await sleep(200);
    logAgent('AssignAgent', '任务已创建', `task-xxx -> ${item.assignee}`);
    logMsg('AssignAgent', 'NotifyAgent', 'notify_task_assigned');
    await sleep(200);
    logAgent('NotifyAgent', '飞书消息发送成功', `通知 ${item.assignee}`);
    await sleep(100);
  }

  logAgent('MinutesAgent', '纪要处理完成', '产品迭代周会');
  logMsg('MinutesAgent', 'Orchestrator', 'minutes_done');

  await pause('讲解完会议纪要，强调：任务分配全自动，负责人即时收到飞书通知');

  banner('  Stage 3: 日报汇总推送  ', C.blue);
  logAgent('Orchestrator', '所有 Agent 处理完成', '触发日报汇总');
  logMsg('Orchestrator', 'NotifyAgent', 'send_daily_report');
  await sleep(400);

  logAgent('NotifyAgent', '汇总今日通知', '7 条消息');
  await sleep(300);

  console.log(`\n  ${C.bold}╔════════════════════════════════════════════════════════════╗${C.reset}`);
  console.log(`  ${C.bold}║              飞书群消息 - 今日办公日报                      ║${C.reset}`);
  console.log(`  ${C.bold}╠════════════════════════════════════════════════════════════╣${C.reset}`);
  console.log(`  ${C.bold}║${C.reset}  1. [task] 处理紧急邮件 -> 李四`);
  console.log(`  ${C.bold}║${C.reset}  2. [task] 合同签署 -> 赵六`);
  console.log(`  ${C.bold}║${C.reset}  3. [email] 今日邮件3封，高优先级2`);
  console.log(`  ${C.bold}║${C.reset}  4. [task] 用户反馈模块提测 -> 张三`);
  console.log(`  ${C.bold}║${C.reset}  5. [task] 支付接口修复 -> 李四`);
  console.log(`  ${C.bold}║${C.reset}  6. [task] 冒烟测试安排 -> 王五`);
  console.log(`  ${C.bold}║${C.reset}  7. [task] 推广物料准备 -> 赵六`);
  console.log(`  ${C.bold}╚════════════════════════════════════════════════════════════╝${C.reset}`);

  await pause('展示飞书最终推送效果，总结系统价值');

  banner('  演示结束  ', C.green);
  console.log(`  ${C.bold}系统特点总结：${C.reset}\n`);
  console.log(`  ${C.cyan}1.${C.reset} 全自动邮件收取与AI分类，无需人工筛选`);
  console.log(`  ${C.cyan}2.${C.reset} 会议纪要自动结构化，行动项一键提取`);
  console.log(`  ${C.cyan}3.${C.reset} 智能负载均衡分配任务`);
  console.log(`  ${C.cyan}4.${C.reset} 飞书机器人实时推送，信息零延迟`);
  console.log(`  ${C.cyan}5.${C.reset} 全链路数据持久化，可追溯可审计\n`);

  console.log(`  ${C.bold}技术栈：${C.reset} Node.js + TypeScript + DeepSeek API + SQLite + 飞书 Webhook`);
  console.log(`  ${C.bold}架构：${C.reset} OpenClaw 多智能体框架，消息总线驱动\n`);

  divider();
  console.log(`\n  ${C.green}${C.bold}✓ 演示完成，感谢观看！${C.reset}\n`);
  process.exit(0);
}

main().catch(e => {
  console.error(`${C.red}错误: ${e.message}${C.reset}`);
  process.exit(1);
});
