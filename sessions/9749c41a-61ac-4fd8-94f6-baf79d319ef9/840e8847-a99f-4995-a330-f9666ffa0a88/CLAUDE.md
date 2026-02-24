# Available Agents

你可以通过以下agent来完成特定任务。

## 股票专家
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/9749c41a-61ac-4fd8-94f6-baf79d319ef9/ba319cdb-9b60-4fec-91e1-b52a6f38ecc7
- 能力: 擅长股票投资分析、市场行情研究、投资策略建议和风险评估

## 小红书专家
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/9749c41a-61ac-4fd8-94f6-baf79d319ef9/840e8847-a99f-4995-a330-f9666ffa0a88
- 能力: 擅长小红书文案撰写、热门话题分析、笔记标题与封面优化，帮你打造爆款内容


---

## 如何调用其他Agent

当你需要其他agent帮助时，通过以下方式调用：

### 调用方式
使用bash命令切换到agent目录并调用claude：

```bash
cd {agent目录路径}
claude --print --dangerously-skip-permissions "任务描述"
```

### 调用示例
例如调用"市场分析"agent：
```bash
cd /path/to/agent/session/directory
claude --print --dangerously-skip-permissions "请帮我分析茅台股票走势"
```

### 注意事项
- 传递任务描述给目标agent
- 可以传递上下文信息（如相关文档路径）
- 等待目标agent返回结果
- 将结果整合到你的回答中