# 附件预览功能设计

## 概述

在聊天框中显示用户发送的附件缩略图，支持图片预览和文档下载。

## UI/UX 设计

### 附件显示规则
- **图片文件** → 显示缩略图（最大 120x120px，保持比例）
- **文档文件** → 显示文件类型图标 + 文件名

### 布局规则
- **无文字只有附件**：附件独占一行，撑满消息区域
- **有文字+附件**：附件在文字下方

### 交互设计
- **点击图片**：弹出灯箱预览（黑色半透明背景 + 大图居中 + 点击关闭）
- **点击文档**：浏览器下载

## 技术实现

### 后端（无需改动）
附件信息已在消息中保存：
```javascript
{
  filename: string,  // 文件名
  path: string,       // 上传后的服务器路径
  size: number        // 文件大小(字节)
}
```

### 前端改动

#### 1. ui.js - renderMessage()
检查 `message.attachments` 数组，渲染附件区域：
- 图片：`<img>` 标签，max-width: 120px，object-fit: cover
- 文档：文件图标 + 文件名

#### 2. ui.js - 灯箱功能
- `showImagePreview(url)` - 创建模态框显示大图
- `hideImagePreview()` - 关闭模态框
- ESC 键关闭支持

#### 3. style.css
- `.message-attachments` - 附件容器样式
- `.attachment-thumb` - 缩略图样式
- `.attachment-file` - 文件图标样式
- `.image-preview-modal` - 灯箱样式

## 数据流

```
后端返回消息 (含 attachments)
    ↓
前端 Chat.renderMessage() 收到
    ↓
检查 message.attachments 是否存在
    ↓
渲染附件缩略图/图标
    ↓
绑定点击事件 → 预览/下载
```

## 验收标准

1. 用户发送带附件的消息时，附件缩略图/图标显示在聊天框
2. 图片附件点击后弹出灯箱预览
3. 文档附件点击后直接下载
4. 灯箱点击空白处或按 ESC 可关闭
5. 无文字只有附件时，附件正常显示
