# Attachment Preview Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Display attachment thumbnails in chat messages, with image preview modal and document download.

**Architecture:** Frontend-only changes to ui.js and style.css. Backend already provides attachment data.

**Tech Stack:** Vanilla JavaScript, CSS3

---

## Task 1: Add CSS for attachment thumbnails and image preview modal

**Files:**
- Modify: `public/css/style.css`

**Step 1: Add CSS styles for attachments and modal**

Add the following CSS at the end of style.css:

```css
/* Attachment Styles */
.message-attachments {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
}

.attachment-thumb {
    width: 120px;
    height: 120px;
    border-radius: 8px;
    object-fit: cover;
    cursor: pointer;
    transition: transform 0.2s ease;
}

.attachment-thumb:hover {
    transform: scale(1.05);
}

.attachment-file {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.2s ease;
    text-decoration: none;
    color: inherit;
}

.attachment-file:hover {
    background: rgba(0, 0, 0, 0.3);
}

.attachment-file .file-icon {
    font-size: 24px;
}

.attachment-file .file-name {
    font-size: 13px;
    max-width: 150px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

/* Image Preview Modal */
.image-preview-modal {
    display: none;
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.9);
    z-index: 10000;
    justify-content: center;
    align-items: center;
    cursor: pointer;
}

.image-preview-modal.active {
    display: flex;
}

.image-preview-modal img {
    max-width: 90%;
    max-height: 90%;
    object-fit: contain;
    border-radius: 4px;
}
```

**Step 2: Verify CSS added correctly**

Run: `grep -n "message-attachments" public/css/style.css`
Expected: Should find the new CSS rules

---

## Task 2: Add attachment rendering to renderMessage in ui.js

**Files:**
- Modify: `public/js/ui.js:112-131`

**Step 1: Read current renderMessage function**

Run: `sed -n '112,131p' public/js/ui.js`

**Step 2: Modify renderMessage to render attachments**

Replace the renderMessage function with this version that checks for attachments:

```javascript
renderMessage(message) {
    const container = this.elements.chatMessages;
    const div = document.createElement('div');
    div.className = `message ${message.role}`;

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = message.role === 'user' ? '👤' : '🤖';

    const content = document.createElement('div');
    content.className = 'message-content';
    content.innerHTML = this.formatMarkdown(message.content);

    div.appendChild(avatar);
    div.appendChild(content);

    // Render attachments if present
    if (message.attachments && message.attachments.length > 0) {
        const attachmentsDiv = document.createElement('div');
        attachmentsDiv.className = 'message-attachments';

        message.attachments.forEach(att => {
            const url = att.path.replace('uploads', '/uploads');
            const isImage = /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(att.filename);

            if (isImage) {
                const img = document.createElement('img');
                img.className = 'attachment-thumb';
                img.src = url;
                img.alt = att.filename;
                img.onclick = () => this.showImagePreview(url);
                attachmentsDiv.appendChild(img);
            } else {
                const fileLink = document.createElement('a');
                fileLink.className = 'attachment-file';
                fileLink.href = url;
                fileLink.download = att.filename;
                fileLink.innerHTML = `
                    <span class="file-icon">📄</span>
                    <span class="file-name">${att.filename}</span>
                `;
                attachmentsDiv.appendChild(fileLink);
            }
        });

        div.appendChild(attachmentsDiv);
    }

    container.appendChild(div);

    // Scroll to bottom
    container.scrollTop = container.scrollHeight;
},
```

**Step 3: Verify the change**

Run: `grep -n "message.attachments" public/js/ui.js`
Expected: Should find the new attachment rendering code

---

## Task 3: Add image preview modal and functions to ui.js

**Files:**
- Modify: `public/js/ui.js`

**Step 1: Find where to add the modal and functions**

Find the init function or end of UI object:

Run: `grep -n "init()" public/js/ui.js`
Result: Line 5

**Step 2: Add image preview modal HTML and functions**

Add the following after the `init()` function (around line 27):

```javascript
// Add image preview modal to DOM
initImagePreviewModal() {
    const modal = document.createElement('div');
    modal.id = 'image-preview-modal';
    modal.className = 'image-preview-modal';
    modal.innerHTML = '<img src="" alt="Preview">';
    document.body.appendChild(modal);

    // Close on click
    modal.addEventListener('click', () => this.hideImagePreview());

    // Close on ESC
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            this.hideImagePreview();
        }
    });
},

showImagePreview(url) {
    const modal = document.getElementById('image-preview-modal');
    if (modal) {
        modal.querySelector('img').src = url;
        modal.classList.add('active');
    }
},

hideImagePreview() {
    const modal = document.getElementById('image-preview-modal');
    if (modal) {
        modal.classList.remove('active');
    }
},
```

**Step 3: Add initImagePreviewModal call to init()**

Find the init function and add the call:

```javascript
init() {
    this.elements = {
        // ... existing code
    };
    this.initImagePreviewModal();  // Add this line
},
```

**Step 4: Verify changes**

Run: `grep -n "showImagePreview\|hideImagePreview" public/js/ui.js`
Expected: Should find both functions defined

---

## Task 4: Add test for attachment rendering

**Files:**
- Create: `tests/public/attachment.test.js`

**Step 1: Create the test file**

```javascript
// Mock fetch and DOM for UI tests
const mockDOM = () => {
    document.body.innerHTML = `
        <div id="chat-messages"></div>
        <div id="auth-modal"></div>
        <div id="app"></div>
    `;
};

// Mock markdownit
window.markdownit = () => ({
    render: (text) => text
});

describe('UI Module - Attachments', () => {
    let UI;

    beforeAll(() => {
        mockDOM();
        const fs = require('fs');
        const path = require('path');
        const uiCode = fs.readFileSync(path.join(__dirname, '../../public/js/ui.js'), 'utf8');

        const wrappedCode = `
            (function() {
                ${uiCode}
                return UI;
            })
        `;
        const createUI = eval(wrappedCode);
        UI = createUI;
        UI.init();
    });

    describe('renderMessage with attachments', () => {
        it('should render image attachment as thumbnail', () => {
            const message = {
                role: 'user',
                content: 'Check this image',
                attachments: [
                    { filename: 'test.png', path: 'uploads/test.png', size: 1024 }
                ]
            };

            UI.renderMessage(message);

            const thumb = document.querySelector('.attachment-thumb');
            expect(thumb).toBeTruthy();
            expect(thumb.src).toContain('/uploads/test.png');
        });

        it('should render file attachment with icon and name', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'See this file',
                attachments: [
                    { filename: 'document.pdf', path: 'uploads/document.pdf', size: 2048 }
                ]
            };

            UI.renderMessage(message);

            const fileLink = document.querySelector('.attachment-file');
            expect(fileLink).toBeTruthy();
            expect(fileLink.querySelector('.file-name').textContent).toBe('document.pdf');
        });

        it('should not render attachments section when no attachments', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Just text'
            };

            UI.renderMessage(message);

            const attachments = document.querySelector('.message-attachments');
            expect(attachments).toBeFalsy();
        });
    });

    describe('image preview modal', () => {
        it('should show modal with image on click', () => {
            UI.showImagePreview('/uploads/test.png');

            const modal = document.getElementById('image-preview-modal');
            expect(modal.classList.contains('active')).toBe(true);
        });

        it('should hide modal on hideImagePreview', () => {
            UI.hideImagePreview();

            const modal = document.getElementById('image-preview-modal');
            expect(modal.classList.contains('active')).toBe(false);
        });
    });
});
```

**Step 2: Run the test**

Run: `npm test -- tests/public/attachment.test.js`
Expected: Tests should pass

---

## Task 5: Commit changes

**Step 1: Check git status**

Run: `git status`

**Step 2: Stage and commit**

Run: `git add public/css/style.css public/js/ui.js tests/public/attachment.test.js`

Run: `git commit -m "feat: add attachment preview in chat messages

- Display image thumbnails in user messages
- Show file icon and name for documents
- Add image preview modal with click to close
- Add ESC key to close modal
- Add unit tests for attachment rendering"`

---

## Summary

| Task | Description |
|------|-------------|
| 1 | Add CSS for attachment thumbnails and image preview modal |
| 2 | Modify renderMessage to render attachments |
| 3 | Add image preview modal functions |
| 4 | Add unit tests |
| 5 | Commit changes |
