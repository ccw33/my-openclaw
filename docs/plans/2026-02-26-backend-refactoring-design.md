# 后端轻量级重构设计方案

## 1. 重构目标

- 消除 `server/routes/chat.js` 中 `/message` 和 `/stream` 路由的重复代码
- 消除 `server/services/claude.js` 中 `sendMessage` 和 `sendMessageStream` 的重复 spawn 逻辑
- 提取路径常量为独立配置模块
- 添加统一的错误处理中间件
- 统一管理所有 Claude CLI 调用
- **保持 API 行为完全不变**

## 2. 验证方式

1. **运行现有测试**：`npm test` 全部通过
2. **API 行为验证**：手动测试登录、创建会话、发送消息、文件上传等核心功能
3. **代码质量检查**：确保无新增警告

## 3. 架构变更

### 当前结构

```
server/
├── index.js
├── routes/
│   ├── auth.js
│   ├── chat.js      ← 有大量重复代码
│   ├── sessions.js
│   ├── agents.js
│   └── logs.js
└── services/
    └── claude.js    ← sendMessage/sendMessageStream 重复
```

### 重构后结构

```
server/
├── index.js
├── config/
│   └── paths.js     ← 新增：路径常量配置
├── middleware/
│   └── errorHandler.js ← 新增：统一错误处理
├── routes/
│   ├── auth.js
│   ├── chat.js      ← 重构：抽取共享逻辑
│   ├── sessions.js
│   ├── agents.js
│   └── logs.js
└── services/
    ├── claude.js    ← 重构：抽取共享 spawn 方法
    └── session.js   ← 新增：session 读写封装
```

## 4. 具体改动

### 4.1 新增 `server/config/paths.js`

统一管理所有路径常量：

```javascript
module.exports = {
    DATA_DIR: path.join(__dirname, '../data'),
    SESSIONS_DIR: path.join(__dirname, '../data/sessions'),
    UPLOADS_DIR: path.join(__dirname, '../uploads'),
    WORKSPACE_DIR: path.join(__dirname, '../../sessions'),

    getSessionPath(userId, sessionId) { ... },
    getUploadPath(userId) { ... },
    getWorkspacePath(userId, projectDir) { ... }
};
```

### 4.2 新增 `server/middleware/errorHandler.js`

统一的错误处理中间件：

```javascript
function errorHandler(err, req, res, next) {
    console.error('[Error]', err);
    res.status(err.status || 500).json({
        error: err.message || 'Internal server error'
    });
}
```

### 4.3 新增 `server/services/session.js`

Session 读写封装：

```javascript
// 加载 session
function loadSession(userId, sessionId) { ... }

// 保存 session
function saveSession(session) { ... }

// 验证 session 存在
function validateSession(userId, sessionId) { ... }
```

### 4.4 重构 `server/routes/chat.js`

抽取共享逻辑：
- `loadSession(userId, sessionId)` → session 加载
- `buildUserMessage(message, files)` → 用户消息构建
- `saveSession(session)` → session 保存

### 4.5 重构 `server/services/claude.js`

抽取共享方法：
- `_spawnClaude(args, prompt, cwd)` → 统一的 spawn 创建
- `_getCommandArgs()` → 统一的命令参数获取
- `_buildLogString(cmdArgs)` → 日志字符串构建

### 4.6 CLI 调用检查

确认所有 Claude CLI 调用都通过 `claudeService`：
- `server/routes/chat.js` → claudeService
- `server/routes/sessions.js` → claudeService.generateTitle
- `server/routes/agents.js` → claudeService.generateAgentProfile

**结论**：所有调用都通过统一入口，无需修改。

## 5. 代码异味消除

| 异味 | 位置 | 解决方案 |
|------|------|----------|
| 重复代码 | chat.js /message 和 /stream | 抽取共享函数 |
| 重复代码 | claude.js sendMessage/sendMessageStream | 抽取共享 spawn 方法 |
| 魔法字符串 | 路径拼接 | 提取到 config/paths.js |
| 缺乏统一错误处理 | 所有路由 | 添加 errorHandler 中间件 |
