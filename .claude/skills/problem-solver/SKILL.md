---
name: problem-solver
description: |
  排查和分析 MyOpenClaw 聊天会话中的问题。当用户说"帮我看看为什么出错了"、"帮我排查问题"、"为什么会这样"等，
  或者发生错误需要分析时使用此 skill。读取 session 目录下的日志文件，分析错误原因，提出修复方案并执行修复。
---

# Problem Solver

## 概述

当用户遇到问题需要排查时，此 skill 帮助你：
1. 读取当前 session 目录下的日志文件
2. 分析错误原因
3. 提出修复方案
4. 用户同意后执行修复并重启服务

## 工作流程

### 1. 读取日志文件

日志文件位于 session 目录下，按类型和日期组织：

```
sessions/{userId}/{sessionId}/
├── logs/
│   ├── api-YYYY-MM-DD.log      # API 请求/响应日志
│   ├── claude-YYYY-MM-DD.log   # Claude Code 输出日志
│   └── error-YYYY-MM-DD.log    # 错误日志
```

使用 Bash 工具读取最近的日志：
```bash
# 读取今天和昨天的错误日志
ls -la sessions/{userId}/{sessionId}/logs/
cat sessions/{userId}/{sessionId}/logs/error-$(date +%Y-%m-%d).log
cat sessions/{userId}/{sessionId}/logs/error-$(date -d yesterday +%Y-%m-%d).log
```

### 2. 分析错误原因

读取日志后，分析：
- 错误类型（API 错误、Claude Code 错误、前端错误）
- 错误堆栈
- 错误发生的时间点
- 相关上下文

### 3. 提出修复方案

根据分析结果：
- 说明发现了什么问题
- 解释问题原因
- 提出具体修复方案（需要修改哪些文件，改什么）

### 4. 执行修复

用户同意后：
1. 使用 Edit 工具修改代码
2. 调用重启 API 使修复生效

重启 API：
```bash
curl -X POST http://localhost:3000/api/sessions/{sessionId}/restart \
  -H "Content-Type: application/json"
```

### 5. 通知用户

告知用户：
- 修复已完成
- 服务已重启
- 请刷新页面测试

## 日志格式

### error-YYYY-MM-DD.log
```
[HH:mm:ss] [LEVEL] Error message
Stack: ...
Context: ...
```

### api-YYYY-MM-DD.log
```
[HH:mm:ss] [METHOD] /api/endpoint
Request: {...}
Response: {...}
```

### claude-YYYY-MM-DD.log
```
[HH:mm:ss] [Claude] Output content
```
