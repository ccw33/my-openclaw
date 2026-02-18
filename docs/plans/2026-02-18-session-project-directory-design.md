# Session 项目目录设计

## 目标

每个 session 对应一个独立的项目目录，Claude CLI 在该目录下执行，以加载该目录的上下文。

## 目录结构

```
sessions/
└── {userId}/
    └── {sessionName}/    # 用 Claude CLI 总结用户第一条消息的意图来命名
        └── (空白目录)
```

## 流程

### 创建 Session

1. 用户发送第一条消息
2. 调用 Claude CLI 总结意图（使用用户输入的语言）
3. 创建目录 `sessions/{userId}/{总结名称}/`
4. 创建 session 记录
5. 在项目目录下调用 Claude CLI 处理消息

### 删除 Session

- 删除 session 时同时删除对应的项目目录

## 实现要点

### 1. 意图总结服务 (`server/services/claude.js`)

添加 `summarizeIntent(userMessage)` 方法：
- 发送简短 prompt 给 Claude CLI，让其用一句话总结用户意图
- 返回 30 字符以内的名称
- 去除非法字符：`\/:*?"<>|`

### 2. Session 创建 (`server/routes/sessions.js`)

- 创建 session 时先调用意图总结服务
- 生成目录名后创建目录
- 将目录名保存到 session 数据中

### 3. Claude CLI 调用 (`server/services/claude.js`)

- 添加 `cwd` 参数支持
- spawn 时使用指定目录作为工作目录

### 4. Chat 处理 (`server/routes/chat.js`)

- 根据 session 获取对应的项目目录路径
- 传递给 claude service

### 5. Session 删除 (`server/routes/sessions.js`)

- 删除 session 记录
- 递归删除对应的项目目录

## 命名冲突处理

如果同名目录已存在，追加序号：
- "代码助手" → "代码助手-1" → "代码助手-2"

## 文件修改清单

| 文件 | 修改内容 |
|------|----------|
| `server/services/claude.js` | 添加 `summarizeIntent()` 方法，添加 `cwd` 参数支持 |
| `server/routes/sessions.js` | 创建/删除 session 时管理项目目录 |
| `server/routes/chat.js` | 传递项目目录路径给 claude service |

## 数据结构更新

Session 数据新增字段：
```json
{
  "id": "uuid",
  "projectDir": "代码助手",  // 项目目录名
  "title": "New Chat",
  "messages": [...],
  "createdAt": "...",
  "updatedAt": "..."
}
```
