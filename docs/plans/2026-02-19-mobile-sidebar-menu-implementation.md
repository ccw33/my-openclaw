# Mobile Sidebar Menu Button Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add hamburger menu button on mobile to open sidebar for session selection.

**Architecture:** Add menu toggle button to chat header, visible only on mobile (< 768px), toggles sidebar open/close state.

**Tech Stack:** Vanilla JavaScript, CSS3 media queries, HTML

---

## Task 1: Add Hamburger Button to HTML

**Files:**
- Modify: `public/index.html:54-57`

**Step 1: Add menu toggle button to chat header**

Edit `public/index.html`, replace lines 54-57:
```html
<header class="chat-header">
    <button id="menu-toggle-btn" class="btn-icon menu-toggle">☰</button>
    <div class="chat-title" id="chat-title">新对话</div>
    <button id="delete-session-btn" class="btn-icon" title="删除会话">🗑️</button>
</header>
```

**Step 2: Commit**

```bash
git add public/index.html
git commit -m "feat: add hamburger menu button to chat header"
```

---

## Task 2: Add Mobile CSS Styles

**Files:**
- Modify: `public/css/style.css:564-581`

**Step 1: Add mobile styles for menu button and header**

Edit `public/css/style.css`, append to existing @media block (around line 581):
```css
/* Mobile menu button */
.menu-toggle {
    display: none;
    background: none;
    border: none;
    font-size: 24px;
    color: var(--text-primary);
    cursor: pointer;
    padding: 8px;
    margin-right: 10px;
}

.chat-header {
    display: flex;
    align-items: center;
}

.chat-title {
    flex: 1;
}

@media (max-width: 768px) {
    .menu-toggle {
        display: flex;
    }

    .sidebar {
        position: fixed;
        left: -280px;
        z-index: 100;
        height: 100%;
        transition: left 0.3s ease;
    }

    .sidebar.open {
        left: 0;
    }

    .message {
        max-width: 95%;
    }
}
```

**Step 2: Commit**

```bash
git add public/css/style.css
git commit -m "feat: add mobile styles for menu button"
```

---

## Task 3: Add JavaScript Event Handler

**Files:**
- Modify: `public/js/app.js` (find appropriate location near other event listeners)

**Step 1: Add menu toggle event listener**

Find where other button event listeners are defined in `public/js/app.js`, add:
```javascript
// Menu toggle button - mobile sidebar
document.getElementById('menu-toggle-btn').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.toggle('open');
});
```

**Step 2: Commit**

```bash
git add public/js/app.js
git commit -m "feat: add menu toggle click handler"
```

---

## Task 4: Manual Verification

**Step 1: Start server**

```bash
npm start
```

**Step 2: Verify on mobile viewport**

1. Open browser DevTools (F12)
2. Toggle device toolbar (Ctrl+Shift+M)
3. Select iPhone or custom 375px width
4. Login to the app
5. Verify hamburger button (☰) appears in top-left
6. Click button - sidebar should slide in from left
7. Click again - sidebar should close

**Step 3: Commit verification**

```bash
git commit --allow-empty -m "test: verify mobile menu button works"
```

---

## Summary

| Task | Description | Files |
|------|-------------|-------|
| 1 | Add HTML button | index.html |
| 2 | Add CSS styles | style.css |
| 3 | Add JS handler | app.js |
| 4 | Manual test | - |
