const express = require('express');
const path = require('path');
const { WebSocketServer } = require('ws');
const { v4: uuidv4 } = require('uuid');
const { spawn } = require('child_process');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-memory storage for conversations
let conversations = new Map();

// Claude CLI Integration
function callClaude(message, conversationHistory = []) {
  return new Promise((resolve, reject) => {
    // Build conversation context
    let fullPrompt = '';

    // Add conversation history
    if (conversationHistory.length > 0) {
      for (const msg of conversationHistory) {
        if (msg.role === 'user') {
          fullPrompt += `User: ${msg.content}\n\n`;
        } else if (msg.role === 'assistant') {
          fullPrompt += `Assistant: ${msg.content}\n\n`;
        }
      }
    }

    fullPrompt += `User: ${message}\n\nAssistant:`;

    const args = [
      '-p',
      '--print',
      '--output-format', 'stream-text',
      '--no-session-persistence',
      fullPrompt
    ];

    console.log('Calling claude with args:', args);

    const claude = spawn('claude', args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env }
    });

    let result = '';
    let error = '';

    claude.stdout.on('data', (data) => {
      result += data.toString();
    });

    claude.stderr.on('data', (data) => {
      error += data.toString();
    });

    claude.on('close', (code) => {
      if (code === 0) {
        resolve(result);
      } else {
        reject(new Error(error || `Claude exited with code ${code}`));
      }
    });

    claude.on('error', (err) => {
      reject(err);
    });
  });
}

// REST API Routes

// Get all conversations
app.get('/api/conversations', (req, res) => {
  const convList = Array.from(conversations.values()).map(conv => ({
    id: conv.id,
    title: conv.title,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt
  }));
  res.json(convList.sort((a, b) => b.updatedAt - a.updatedAt));
});

// Create new conversation
app.post('/api/conversations', (req, res) => {
  const id = uuidv4();
  const conversation = {
    id,
    title: 'New Chat',
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  conversations.set(id, conversation);
  res.json(conversation);
});

// Get specific conversation
app.get('/api/conversations/:id', (req, res) => {
  const conv = conversations.get(req.params.id);
  if (!conv) {
    return res.status(404).json({ error: 'Conversation not found' });
  }
  res.json(conv);
});

// Delete conversation
app.delete('/api/conversations/:id', (req, res) => {
  if (conversations.has(req.params.id)) {
    conversations.delete(req.params.id);
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'Conversation not found' });
  }
});

// Chat endpoint (non-streaming for simplicity)
app.post('/api/chat', async (req, res) => {
  const { message, conversationId } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Message is required' });
  }

  let conversation;

  if (conversationId && conversations.has(conversationId)) {
    conversation = conversations.get(conversationId);
  } else {
    // Create new conversation
    const id = uuidv4();
    conversation = {
      id,
      title: message.substring(0, 50) + (message.length > 50 ? '...' : ''),
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    conversations.set(id, conversation);
  }

  // Add user message
  conversation.messages.push({
    role: 'user',
    content: message,
    timestamp: Date.now()
  });

  try {
    // Get response from Claude
    const response = await callClaude(message, conversation.messages.slice(0, -1));

    // Add assistant message
    conversation.messages.push({
      role: 'assistant',
      content: response,
      timestamp: Date.now()
    });

    // Update conversation
    conversation.updatedAt = Date.now();
    conversations.set(conversation.id, conversation);

    res.json({
      conversation: {
        id: conversation.id,
        title: conversation.title,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt
      },
      message: {
        role: 'assistant',
        content: response,
        timestamp: Date.now()
      }
    });
  } catch (error) {
    console.error('Claude error:', error);
    res.status(500).json({ error: error.message });
  }
});

// WebSocket Server
const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  console.log('WebSocket client connected');

  ws.on('message', async (data) => {
    try {
      const parsed = JSON.parse(data.toString());

      if (parsed.type === 'chat') {
        const { message, conversationId } = parsed;

        let conversation;

        if (conversationId && conversations.has(conversationId)) {
          conversation = conversations.get(conversationId);
        } else {
          const id = uuidv4();
          conversation = {
            id,
            title: message.substring(0, 50) + (message.length > 50 ? '...' : ''),
            messages: [],
            createdAt: Date.now(),
            updatedAt: Date.now()
          };
          conversations.set(id, conversation);

          ws.send(JSON.stringify({
            type: 'conversation_created',
            conversation: {
              id: conversation.id,
              title: conversation.title,
              createdAt: conversation.createdAt,
              updatedAt: conversation.updatedAt
            }
          }));
        }

        // Add user message
        conversation.messages.push({
          role: 'user',
          content: message,
          timestamp: Date.now()
        });

        try {
          // Call Claude with streaming simulation
          const response = await callClaude(message, conversation.messages.slice(0, -1));

          // Send response in chunks for effect
          const chunkSize = 50;
          for (let i = 0; i < response.length; i += chunkSize) {
            const chunk = response.substring(i, i + chunkSize);
            ws.send(JSON.stringify({
              type: 'chunk',
              content: chunk
            }));
            await new Promise(resolve => setTimeout(resolve, 10));
          }

          // Add assistant message
          conversation.messages.push({
            role: 'assistant',
            content: response,
            timestamp: Date.now()
          });

          // Update conversation
          conversation.updatedAt = Date.now();
          conversations.set(conversation.id, conversation);

          ws.send(JSON.stringify({ type: 'done' }));
        } catch (error) {
          ws.send(JSON.stringify({
            type: 'error',
            message: error.message
          }));
        }
      }
    } catch (error) {
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Invalid message format'
      }));
    }
  });

  ws.on('close', () => {
    console.log('WebSocket client disconnected');
  });
});

console.log(`WebSocket server running on ws://localhost:${PORT}/ws`);
