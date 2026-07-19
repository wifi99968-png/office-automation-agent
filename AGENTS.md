# Agent 定义

## Agent 列表

| Agent | 职责 | 核心Skill | 权限等级 |
|-------|------|-----------|----------|
| EmailAgent | 邮件收取与智能处理 | EmailSkill | Level 1 |
| MinutesAgent | 会议纪要生成 | MinutesSkill | Level 0 |
| AssignAgent | 任务智能分配 | AssignSkill | Level 1 |
| SummaryAgent | 日报周报汇总 | SummarySkill | Level 0 |
| NotifyAgent | 消息通知与推送 | NotifySkill | Level 0 |

## Agent 详细定义

### EmailAgent
- **输入**：定时触发 / 手动指令 / IMAP邮箱
- **输出**：邮件分类结果、关键信息JSON、回复草稿
- **触发条件**：每10分钟定时检查，或收到"检查邮件"指令
- **协作**：发现任务类邮件时，向AssignAgent发送创建任务请求

### MinutesAgent
- **输入**：会议文字记录（来自飞书消息或文件）
- **输出**：结构化纪要Markdown、行动项列表
- **触发条件**：收到"生成纪要"指令 + 会议记录文本
- **协作**：提取行动项后，向AssignAgent发送批量创建任务请求

### AssignAgent
- **输入**：新任务 / 会议纪要行动项 / 分配指令
- **输出**：分配结果、任务状态更新
- **触发条件**：收到任务创建请求，或手动查询任务状态
- **策略**：默认按负载最低分配，支持轮询模式
- **协作**：分配完成后，向NotifyAgent发送通知请求

### SummaryAgent
- **输入**：成员工作日志 / 日报汇总指令
- **输出**：团队日报Markdown
- **触发条件**：每日定时（如18:00）或手动触发
- **状态**：预留接口，Should Have功能

### NotifyAgent
- **输入**：各类处理结果
- **输出**：飞书消息（文本/Markdown/卡片）
- **触发条件**：被其他Agent调用，或收到通知指令
- **规则**：消息发送失败不阻塞业务流程，记录日志后重试

## Agent 消息协议

### 消息格式
```json
{
  "id": "msg-{timestamp}-{random}",
  "from": "Agent名称",
  "to": "Agent名称",
  "type": "request | response | event",
  "action": "动作名称",
  "payload": {},
  "timestamp": 1721280000000,
  "correlationId": "关联ID"
}
```

### 标准动作
| 动作 | 发起Agent | 目标Agent | 说明 |
|------|-----------|-----------|------|
| create_task | EmailAgent/MinutesAgent | AssignAgent | 创建新任务 |
| assign_result | AssignAgent | NotifyAgent | 发送分配通知 |
| notify | Any | NotifyAgent | 发送通用通知 |
| query_tasks | Any | AssignAgent | 查询任务列表 |
