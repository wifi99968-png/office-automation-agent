# 企业办公自动化系统

基于 OpenClaw 多智能体框架的智能办公助手，自动化处理邮件、会议纪要、任务分配和日报汇总。

## 项目概述

企业日常办公中存在大量重复性工作：邮件处理、会议纪要、任务分配、日报周报等。本系统通过 AI Agent 自动化这些事务性工作，提升团队效率。

## 功能特性

- **邮件智能处理**：自动分类邮件、提取关键信息、生成回复草稿
- **会议纪要生成**：从文字转录生成结构化纪要，提取行动项
- **任务智能分配**：根据成员负载自动分配任务，跟踪进度
- **日报智能汇总**：收集成员日志，自动生成团队日报
- **飞书消息推送**：通过飞书机器人实时推送处理结果

## 系统架构

```
用户层 → Gateway接入层 → Agent业务层 → Skills技能层 → 数据层
```

| Agent | 职责 |
|-------|------|
| 邮件Agent | 邮件收取与智能处理 |
| 纪要Agent | 会议纪要生成 |
| 分配Agent | 任务智能分配 |
| 汇总Agent | 日报周报汇总 |
| 通知Agent | 消息通知与推送 |

## 技术栈

- **框架**：OpenClaw 多智能体框架
- **语言**：TypeScript / Node.js >= v22
- **模型**：DeepSeek-V4 Chat（主力）
- **消息平台**：飞书机器人
- **存储**：SQLite
- **协议**：IMAP/SMTP

## 快速开始

### 环境要求

- Node.js >= v22
- OpenClaw CLI
- Git

### 安装步骤

```bash
# 1. 克隆仓库
git clone <your-repo-url>
cd office-automation-agent

# 2. 安装依赖
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env 填入 API Key 和飞书配置

# 4. 初始化数据库
npm run db:init

# 5. 启动系统
npm run dev
```

### 配置说明

编辑 `config.json` 和 `.env` 文件：

| 配置项 | 说明 | 位置 |
|--------|------|------|
| MODEL_API_KEY | 大模型 API Key | .env |
| FEISHU_APP_ID | 飞书应用 ID | .env |
| FEISHU_APP_SECRET | 飞书应用 Secret | .env |
| IMAP_HOST | 邮件服务器地址 | config.json |
| IMAP_USER | 邮箱账号 | .env |
| IMAP_PASS | 邮箱密码 | .env |

## 项目结构

```
├── src/
│   ├── agents/          # Agent 定义
│   ├── skills/          # Skill 实现
│   ├── db/              # 数据库操作
│   ├── utils/           # 公共工具
│   └── types/           # 全局类型
├── tests/               # 测试用例
├── config.json          # 全局配置
├── permissions.json     # 权限配置
├── SOUL.md              # 系统灵魂
├── AGENTS.md            # Agent 配置
└── MEMORY.md            # 记忆配置
```

## 团队信息

| 姓名 | 角色 | 职责 |
|------|------|------|
| 成员A | 项目经理 | 需求分析、进度管理、路演 |
| 成员B | 架构师 | 架构设计、Agent配置、集成 |
| 成员C | 开发工程师 | Skill开发、单元测试 |
| 成员D | 开发/测试 | Skill开发、文档、PPT |

## 已知问题

- P3: UI 界面暂未实现，当前通过飞书消息交互
- P3: 语音转写功能待后续迭代

## 许可证

MIT
