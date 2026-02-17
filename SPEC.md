# MyOpenClaw - Web Chat Application Specification

## 1. Project Overview

- **Project Name**: MyOpenClaw
- **Project Type**: Web-based AI Chat Application
- **Core Functionality**: A web-based chat interface that connects to Claude Code CLI (`claude -p`) for AI conversations, similar to OpenClaw and Cherry Studio
- **Target Users**: Developers and users who want to interact with Claude Code through a modern web interface

## 2. Technical Architecture

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js (lightweight, easy to deploy)
- **Key Integration**: Child process to invoke `claude -p` command
- **Communication**: REST API for message handling, WebSocket for streaming responses

### Frontend
- **Technology**: Vanilla HTML/CSS/JavaScript (no heavy frameworks for simplicity)
- **UI Library**: None (custom modern UI)
- **Communication**: Fetch API for REST, WebSocket for real-time streaming

## 3. UI/UX Specification

### Layout Structure

**Main Layout**
- Full viewport height application
- Sidebar (left): Conversation list and new chat button
- Main content (right): Chat interface

**Chat Interface**
- Header: Model selector, settings
- Messages area: Scrollable message list
- Input area: Text input with send button

### Visual Design

**Color Palette**
- Background (dark): `#1a1a2e`
- Sidebar: `#16213e`
- Primary accent: `#0f3460`
- Secondary accent: `#e94560`
- Text primary: `#eaeaea`
- Text secondary: `#a0a0a0`
- User message bubble: `#0f3460`
- AI message bubble: `#1f2937`
- Input background: `#0f0f23`
- Border: `#2d2d44`

**Typography**
- Font family: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- Heading sizes: 24px (h1), 20px (h2), 16px (h3)
- Body text: 14px
- Small text: 12px

**Spacing System**
- Base unit: 8px
- Margins: 8px, 16px, 24px, 32px
- Paddings: 8px, 12px, 16px, 24px
- Border radius: 8px (buttons), 12px (cards), 16px (message bubbles)

**Visual Effects**
- Subtle shadows: `0 4px 6px rgba(0, 0, 0, 0.3)`
- Smooth transitions: `all 0.2s ease`
- Hover effects: Slight brightness increase

### Components

**Sidebar**
- New chat button (prominent)
- Conversation list items (hover effect)
- Active conversation highlight
- Delete conversation button

**Chat Header**
- Model indicator
- Status indicator (connected/disconnected)
- Clear conversation button

**Message Bubbles**
- User messages: Right-aligned, accent color background
- AI messages: Left-aligned, dark background
- Timestamp on hover
- Markdown rendering support

**Input Area**
- Multiline textarea
- Send button (icon)
- Placeholder text
- Auto-resize height

## 4. Functionality Specification

### Core Features

1. **Conversation Management**
   - Create new conversations
   - List all conversations
   - Delete conversations
   - Auto-save conversations to localStorage

2. **Chat Functionality**
   - Send text messages
   - Receive streaming responses from Claude
   - Markdown rendering (basic: bold, italic, code blocks)
   - Code syntax highlighting (basic)

3. **Claude Integration**
   - Invoke `claude -p` command with user message
   - Stream response in real-time
   - Handle conversation context
   - Error handling and reconnection

4. **Real-time Communication**
   - WebSocket for bidirectional streaming
   - Message status indicators
   - Typing indicator

### User Interactions

1. Click "New Chat" → Creates new conversation, clears input
2. Type message + Enter/Click Send → Sends to Claude, displays response
3. Click conversation in sidebar → Loads that conversation
4. Click delete → Removes conversation

### Edge Cases

- Empty message submission (prevent)
- Claude command failure (show error, allow retry)
- Long messages (handle scrolling)
- Network/WebSocket disconnection (show status, attempt reconnect)

## 5. API Specification

### REST Endpoints

```
GET  /api/conversations      - List all conversations
POST /api/conversations      - Create new conversation
GET  /api/conversations/:id  - Get specific conversation
DELETE /api/conversations/:id - Delete conversation
POST /api/chat               - Send message, get response
```

### WebSocket Events

```
ws://localhost:3000/chat
- send: { type: 'message', content: string, conversationId: string }
- receive: { type: 'chunk', content: string }
- receive: { type: 'done' }
- receive: { type: 'error', message: string }
```

## 6. File Structure

```
my-openclaw/
├── package.json
├── server/
│   ├── index.js          # Express server entry
│   ├── claude.js         # Claude CLI integration
│   ├── conversations.js  # Conversation storage
│   └── websocket.js     # WebSocket handler
├── public/
│   ├── index.html        # Main HTML
│   ├── css/
│   │   └── style.css    # Styles
│   └── js/
│       ├── app.js       # Main application
│       ├── chat.js      # Chat functionality
│       └── storage.js   # LocalStorage handling
└── SPEC.md
```

## 7. Acceptance Criteria

1. ✅ Application loads without errors in browser
2. ✅ Can create new conversation
3. ✅ Can send message and receive response from Claude
4. ✅ Streaming response displays in real-time
5. ✅ Can switch between conversations
6. ✅ Can delete conversations
7. ✅ UI matches specified color scheme and typography
8. ✅ Responsive layout (works on different screen sizes)
9. ✅ WebSocket connection stable
10. ✅ Error handling works gracefully
