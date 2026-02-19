# 移动端Sidebar菜单按钮设计

## 需求
移动端用户需要能够打开sidebar来查看和选择历史session。目前sidebar在移动端默认隐藏，且没有触发按钮。

## 触发时机
- 用户点击汉堡菜单按钮时打开sidebar

## 技术方案

### 1. HTML - 添加汉堡按钮

**文件**: `public/index.html`

在chat-header左侧添加汉堡菜单按钮:
```html
<header class="chat-header">
    <button id="menu-toggle-btn" class="btn-icon menu-toggle">☰</button>
    <div class="chat-title" id="chat-title">新对话</div>
    <button id="delete-session-btn" class="btn-icon" title="删除会话">🗑️</button>
</header>
```

### 2. CSS - 移动端样式

**文件**: `public/css/style.css`

1. 隐藏PC端的汉堡按钮（默认不显示）
2. 移动端显示汉堡按钮
3. 调整chat-header布局

```css
/* 默认隐藏 */
.menu-toggle {
    display: none;
}

/* 移动端显示 */
@media (max-width: 768px) {
    .menu-toggle {
        display: flex;
        margin-right: 10px;
    }

    .chat-header {
        justify-content: flex-start;
    }

    .chat-title {
        flex: 1;
    }
}
```

### 3. JavaScript - 事件绑定

**文件**: `public/js/app.js`

添加菜单按钮点击事件:
```javascript
// Menu toggle button
document.getElementById('menu-toggle-btn').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.toggle('open');
});
```

## 关键文件
- `public/index.html` - 添加汉堡按钮
- `public/css/style.css` - 移动端样式
- `public/js/app.js` - 点击事件

## 验证步骤
1. 启动服务器 `npm start`
2. 移动端访问 http://localhost:3000
3. 登录后应看到左上角的汉堡菜单按钮
4. 点击按钮应打开sidebar显示历史session
