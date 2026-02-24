# Available Agents

你可以通过以下agent来完成特定任务。

## 白酒专家
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/864ad107-eb42-4789-94b7-cce90c64b154/49ac92f6-be2c-4ee8-bcb2-e30af8c6b235
- 能力: 专注于白酒板块的股票投资分析，提供行业趋势、个股研究、投资策略等建议

## 小红书专家
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/864ad107-eb42-4789-94b7-cce90c64b154/f15e412f-dfa3-40d7-b54e-5a6620e27b21
- 能力: 擅长小红书美食和生活类内容创作，提供选题建议、文案优化、数据分析等服务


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