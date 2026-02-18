# Session 项目目录设计

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:writing-plans to create implementation plan after this design is approved.

**Goal:** 每个 session 对应独立的项目目录，Claude Code CLI 在各自目录运行并通过 `--continue` 继承对话历史

**Architecture:** Session 创建时生成 UUID 目录，消息发送时使用 `--continue` 继续对话

---

## 需求概述

1. 每个 session 拥有独立的文件系统目录
2. Claude Code CLI 在对应项目目录下运行
3. 使用 `--continue` 参数继承对话上下文
4. 使用 `--dangerously-skip-permissions` 跳过权限确认
5. Session 目录不存在时返回错误

---

## 目录结构

```
sessions/
├── {userId}/
│   ├── {sessionId}/           # UUID 格式目录
│   │   └── .claude/           # Claude Code 状态目录（自动创建）
│   └── {sessionId}/
```

**项目根目录:** `sessions/{userId}/{sessionId}/`

---

## API 设计

### Session 创建

- **请求:** `POST /api/sessions`
- **响应:**
  ```json
  {
    "id": "uuid",
    "projectDir": "uuid",
    "title": "New Chat"
  }
  ```
- **处理:**
  1. 生成 UUID 作为 sessionId
  2. 创建目录 `sessions/{userId}/{sessionId}/`
  3. 保存 session 元数据（包含 `projectDir: sessionId`）

### 消息发送

- **请求:** `POST /api/chat/stream`
- **核心命令:**
  ```bash
  claude --print \
    --dangerously-skip-permissions \
    --continue
  ```
- **参数说明:**

| 参数 | 作用 |
|------|------|
| `-p --print` | 非交互模式，输出后退出 |
| `--dangerously-skip-permissions` | 跳过权限确认 |
| `--continue` | 继续当前目录的最近对话 |
| `cwd` | 设置为 `sessions/{userId}/{sessionId}/` |

- **工作目录:** 每个 session 在独立目录下运行，Claude Code 会自动在 `.claude/` 目录下保存对话历史

---

## 错误处理

| 场景 | 处理 |
|------|------|
| 目录不存在 | 返回 404 错误 "项目目录不存在" |
| Claude CLI 错误 | 捕获 stderr，返回错误信息 |

---

## 现有代码修改

### server/services/claude.js

1. `sendMessage` 方法：添加 `projectDir` 参数，设置 `cwd` 为项目目录
2. `sendMessageStream` 方法：添加 `projectDir` 参数，设置 `cwd` 为项目目录
3. 命令参数：添加 `--dangerously-skip-permissions --continue`

### server/routes/chat.js

1. 获取 session 的 `projectDir`
2. 构造项目目录路径并验证存在性
3. 传递 `projectDir` 给 Claude 服务

### server/routes/sessions.js

1. 创建 session 时生成 UUID
2. 创建对应的项目目录
3. 保存 `projectDir` 到 session 数据

---

## 测试验证

1. 创建新 session 后验证目录已创建
2. 发送消息后验证 `.claude/` 目录存在
3. 多次发送消息验证上下文继承
4. 删除 session 后验证目录已删除
