# MyOpenClaw - 技术规格文档

## 1. 项目概述

- **项目名称**: MyOpenClaw
- **项目类型**: Web AI 聊天应用
- **核心功能**: 通过网页界面使用 Claude Code CLI 进行 AI 对话
- **目标用户**: 希望使用本地 Claude Code 进行对话的用户

## 2. 技术架构

### 2.1 系统架构
```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   H5 前端       │ ──▶ │   Node.js       │ ──▶ │  Claude Code    │
│  (浏览器)       │     │   后端服务      │     │  CLI            │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

### 2.2 技术栈
- **前端**: HTML5 + CSS3 + Vanilla JavaScript (类似 Cherry Studio UI)
- **后端**: Node.js + Express
- **AI 引擎**: Claude Code CLI (`claude -c -p`)
- **数据存储**: 本地文件系统 (JSON)
- **用户认证**: Session-based

### 2.3 目录结构
```
my-openclaw/
├── server/
│   ├── index.js          # 主服务器
│   ├── routes/
│   │   ├── auth.js      # 认证路由
│   │   ├── chat.js      # 对话路由
│   │   └── sessions.js  # 会话管理路由
│   ├── services/
│   │   ├── claude.js    # Claude Code CLI 集成
│   │   └── auth.js      # 认证服务
│   ├── middleware/
│   │   └── auth.js      # 认证中间件
│   └── data/
│       ├── users.json   # 用户数据
│       └── sessions/    # 会话数据
├── public/
│   ├── index.html       # 主页面
│   ├── css/
│   │   └── style.css    # 样式
│   └── js/
│       ├── app.js       # 主应用逻辑
│       ├── api.js       # API 调用
│       ├── chat.js      # 聊天组件
│       └── ui.js        # UI 组件
└── package.json
```

## 3. 功能规格

### 3.1 用户认证
- 注册功能 (用户名、密码)
- 登录功能
- Session 管理
- 密码加密存储 (bcrypt)

### 3.2 多会话管理
- 创建新会话
- 会话列表展示
- 切换会话
- 删除会话
- 每个会话独立保存对话历史

### 3.3 AI 对话
- 发送消息给 Claude Code CLI
- 流式接收响应 (Server-Sent Events)
- 显示打字机效果
- 支持 Markdown 渲染
- 代码高亮

### 3.4 文件/图片上传
- 支持拖拽上传
- 支持点击选择文件
- 支持图片预览
- 文件路径传递给 Claude Code

### 3.5 本地历史记录
- 所有会话保存到本地文件系统
- 自动保存对话内容
- 支持历史记录加载

### 3.6 前端 UI (类似 Cherry Studio)
- 左侧边栏：会话列表
- 中间区域：聊天消息
- 底部：输入框 + 发送按钮
- 顶部：应用标题 + 用户信息

## 4. API 设计

### 4.1 认证 API
- `POST /api/auth/register` - 注册
- `POST /api/auth/login` - 登录
- `POST /api/auth/logout` - 登出
- `GET /api/auth/me` - 获取当前用户

### 4.2 会话 API
- `GET /api/sessions` - 获取所有会话
- `POST /api/sessions` - 创建新会话
- `GET /api/sessions/:id` - 获取会话详情
- `DELETE /api/sessions/:id` - 删除会话

### 4.3 聊天 API
- `POST /api/chat/message` - 发送消息
- `GET /api/chat/stream` - SSE 流式响应

## 5. 验收标准

- [ ] 用户可以注册和登录
- [ ] 登录后可以看到会话列表
- [ ] 可以创建新会话
- [ ] 可以在会话中发送消息
- [ ] Claude Code CLI 返回的响应显示在界面中
- [ ] 可以上传文件/图片
- [ ] 对话历史自动保存
- [ ] UI 类似 Cherry Studio
