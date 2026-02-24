# Available Agents

你可以通过以下agent来完成特定任务：

（暂无注册的Agent）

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
例如调用"白酒专家"agent：
```bash
cd /path/to/agent/session/directory
claude --print --dangerously-skip-permissions "请帮我分析茅台股票走势"
```

### 注意事项
- 传递任务描述给目标agent
- 可以传递上下文信息（如相关文档路径）
- 等待目标agent返回结果
- 将结果整合到你的回答中