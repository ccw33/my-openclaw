# MyOpenClaw

基于 Web 的 AI 聊天应用，使用 Claude Code CLI 作为后端引擎。

## 功能特性

- 用户认证（注册/登录）
- 多会话管理
- Claude Code CLI 集成
- 文件/图片上传
- 类似 Cherry Studio 的 H5 UI

## 启动命令

```bash
# 安装依赖
npm install

# 启动服务
npm start
```

服务启动后访问 http://localhost:3000

## 技术栈

- **前端**: Vanilla JavaScript + CSS3
- **后端**: Node.js + Express
- **AI**: Claude Code CLI (`claude --print`)

## 测试

```bash
npm test
```

## 开发

本项目使用 Superpowers 进行开发，遵循 TDD 流程。

详见 [CLAUDE.md](./CLAUDE.md)
