# Available Agents

你可以通过以下agent来完成特定任务：

## 股票专家
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/5ac647cf-ca3f-4519-8a8a-11faf2ca596e/077c0bcc-ac03-4b87-87d2-4f83c9b5c8dd
- 能力: 擅长股票投资分析，包括基本面分析、技术面分析、个股研究、投资组合建议和市场趋势判断。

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
例如调用"股票专家"agent：
```bash
cd /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/5ac647cf-ca3f-4519-8a8a-11faf2ca596e/077c0bcc-ac03-4b87-87d2-4f83c9b5c8dd
claude --print --dangerously-skip-permissions "请帮我分析茅台股票走势"
```

### 注意事项
- 传递任务描述给目标agent上下文信息（如相关
- 可以传递文档路径）
- 等待目标agent返回结果
- 将结果整合到你的回答中
