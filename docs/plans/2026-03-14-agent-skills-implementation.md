# Agent Skills 实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在 `workspace/{userId}/.claude/skills/` 目录下为每个注册的 agent 创建 skill 文件，替代原有的 CLAUDE.md 方式

**Architecture:** 每个 agent 对应一个 skill 目录，包含 SKILL.md 文件。Skill 中封装了调用命令和记录逻辑。用户可通过 `/agent名称` 直接调用

**Tech Stack:** Node.js, Express, 文件系统操作

---

## Task 1: 创建 updateUserAgentSkills 函数

**Files:**
- Modify: `server/routes/agents.js:29-152`

**Step 1: 添加 skills 目录路径获取函数**

在 `getUserProjectDir` 函数后添加：

```javascript
// Get user .claude/skills directory
function getUserSkillsDir(userId) {
    return path.join(getUserProjectDir(userId), '.claude', 'skills');
}
```

**Step 2: 创建 updateUserAgentSkills 函数**

在 `updateUserAgentFiles` 函数前添加：

```javascript
// Update workspace/{userId}/.claude/skills/ with agent skills
function updateUserAgentSkills(userId) {
    const skillsDir = getUserSkillsDir(userId);
    const userDir = getUserProjectDir(userId);

    // Ensure skills directory exists
    if (!fs.existsSync(skillsDir)) {
        fs.mkdirSync(skillsDir, { recursive: true });
    }

    // Get all agents for this user
    const agents = agentsService.getUserAgents(userId);

    // Get existing skill directories
    const existingSkills = fs.existsSync(skillsDir)
        ? fs.readdirSync(skillsDir).filter(f => fs.statSync(path.join(skillsDir, f)).isDirectory())
        : [];

    // Remove skills for agents that no longer exist
    const agentNames = agents.map(a => a.name);
    for (const skill of existingSkills) {
        if (!agentNames.includes(skill)) {
            fs.rmSync(path.join(skillsDir, skill), { recursive: true, force: true });
            console.log('[Agents] Removed skill:', skill);
        }
    }

    // Create/update skills for each agent
    for (const agent of agents) {
        const skillDir = path.join(skillsDir, agent.name);
        const skillMdPath = path.join(skillDir, 'SKILL.md');

        // Create skill directory
        if (!fs.existsSync(skillDir)) {
            fs.mkdirSync(skillDir, { recursive: true });
        }

        // Generate skill content
        const skillContent = `---
name: ${agent.name}
description: ${agent.capabilities}
---

# 调用 ${agent.name} Agent

当用户需要${agent.capabilities}时，使用以下命令调用：

\`\`\`bash
cd ~/.my-openclaw/workspace/${userId}/${agent.sessionId}
echo "用户问题：$ARGUMENTS" | claude --print --dangerously-skip-permissions --continue
\`\`\`

调用完成后，必须记录到 agent-calls.jsonl：

\`\`\`bash
echo '{"caller_session":"${CLAUDE_SESSION_ID}","agent_session":"${agent.sessionId}","agent_name":"${agent.name}","timestamp":"'$(date -u +%Y-%m-%dT%H:%M:%SZ)'"}' >> ~/.my-openclaw/workspace/${userId}/agent-calls.jsonl
\`\`\`

将结果返回给用户。
`;

        fs.writeFileSync(skillMdPath, skillContent);
        console.log('[Agents] Created/updated skill:', agent.name);
    }

    console.log('[Agents] Updated user skills:', { userId, agentsCount: agents.length });
}
```

**Step 3: 运行测试验证语法正确**

Run: `node -c server/routes/agents.js`
Expected: 无语法错误

**Step 4: Commit**

```bash
git add server/routes/agents.js
git commit -m "feat: add updateUserAgentSkills function"
```

---

## Task 2: 修改 updateUserAgentFiles 函数

**Files:**
- Modify: `server/routes/agents.js:30-152`

**Step 1: 简化 CLAUDE.md 内容为空**

找到 `updateUserAgentFiles` 函数中的 `claudeMdContent` 变量，修改为：

```javascript
const claudeMdContent = `# My Project

`;
```

**Step 2: 运行测试验证**

Run: `node -c server/routes/agents.js`
Expected: 无语法错误

**Step 3: Commit**

```bash
git add server/routes/agents.js
git commit -m "refactor: simplify CLAUDE.md to empty content"
```

---

## Task 3: 在注册/注销时调用 updateUserAgentSkills

**Files:**
- Modify: `server/routes/agents.js:166-225` (注册)
- Modify: `server/routes/agents.js:227-250` (注销)

**Step 1: 在注册 agent 后调用 updateUserAgentSkills**

在 `router.post('/', ...)` 函数的 `agentsService.addAgent(agent)` 后添加：

```javascript
// Update user skills
updateUserAgentSkills(userId);
```

**Step 2: 在注销 agent 后调用 updateUserAgentSkills**

在 `router.delete('/by-session/:sessionId', ...)` 函数的 `agentsService.removeAgent(agent.id, userId)` 后添加：

```javascript
// Update user skills
updateUserAgentSkills(userId);
```

**Step 3: 运行测试验证**

Run: `node -c server/routes/agents.js`
Expected: 无语法错误

**Step 4: Commit**

```bash
git add server/routes/agents.js
git commit -m "feat: call updateUserAgentSkills on agent register/unregister"
```

---

## Task 4: 清理旧的 hook 配置

**Files:**
- Modify: `server/routes/agents.js:134-149`

**Step 1: 删除 settings.json 中的 hook 配置**

找到 `settingsContent` 变量，修改为：

```javascript
const settingsContent = {};
```

**Step 2: 运行测试验证**

Run: `node -c server/routes/agents.js`
Expected: 无语法错误

**Step 3: Commit**

```bash
git add server/routes/agents.js
git commit -m "refactor: remove hook configuration from settings.json"
```

---

## Task 5: 手动测试验证

**Step 1: 启动服务器**

Run: `npm start`

**Step 2: 注册一个 agent 并验证 skills 目录创建**

1. 登录用户 test/test
2. 创建一个 session 并发送消息
3. 注册该 session 为 agent
4. 检查 `~/.my-openclaw/workspace/{userId}/.claude/skills/` 目录是否创建

**Step 3: 验证 skill 可以被调用**

在 CLI 中测试 `/agent名称` 是否可以调用

**Step 4: 验证调用记录**

检查 `agent-calls.jsonl` 是否正确记录

**Step 5: 注销 agent 并验证 skill 删除**

---

## 完成

**Plan complete and saved to `docs/plans/2026-03-14-agent-skills-implementation.md`. Two execution options:**

**1. Subagent-Driven (this session)** - I dispatch fresh subagent per task, review between tasks, fast iteration

**2. Parallel Session (separate)** - Open new session with executing-plans, batch execution with checkpoints

**Which approach?**
