# 记忆系统配置

## 记忆类型

| 类型 | 存储位置 | 用途 | TTL |
|------|----------|------|-----|
| 短期记忆 | SQLite tasks/emails 表 | 任务状态、邮件记录、会议纪要 | 永久 |
| 长期记忆 | SQLite team_members 表 | 团队成员信息、负载历史 | 永久 |
| 上下文记忆 | 运行时代码变量 | 单次会话中的Agent协作状态 | 会话结束 |

## 记忆访问规则

- EmailAgent 可读写 emails 表
- MinutesAgent 可读写 minutes 表
- AssignAgent 可读写 tasks 表，只读 team_members 表
- SummaryAgent 只读 tasks/emails/minutes 表
- NotifyAgent 不直接访问数据库，通过其他Agent获取数据

## 数据保留策略

- 邮件记录：保留90天，过期自动归档
- 会议纪要：永久保留
- 任务记录：完成后保留365天
- 审计日志：保留30天

## 记忆键值索引

| 键 | 值 | 说明 |
|----|----|------|
| last_email_check | ISO时间字符串 | 上次邮件检查时间 |
| last_round_robin_index | 数字 | 轮询分配上次索引 |
| daily_report_date | YYYY-MM-DD | 上次日报生成日期 |
