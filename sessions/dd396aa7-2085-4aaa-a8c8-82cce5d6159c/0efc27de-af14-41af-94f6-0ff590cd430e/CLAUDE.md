# Available Agents

你可以通过以下agent来完成特定任务：

## A股专家
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/dd396aa7-2085-4aaa-a8c8-82cce5d6159c/f25d8b9f-6dd4-4c51-a4cf-03bcba587e41
- 能力: 擅长分析A股市场，提供基本面、政策面、资金面和技术面的投资分析框架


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