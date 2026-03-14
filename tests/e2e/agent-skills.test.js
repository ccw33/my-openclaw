/**
 * E2E Test: Agent Skills 功能测试
 *
 * 测试目标：
 * 1. 注册 agent 后，.claude/skills/ 目录下创建对应的 skill
 * 2. SKILL.md 内容正确
 * 3. 验证 skill 可以被调用
 */

const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const BASE_URL = 'http://localhost:3000';
const TEST_USER = 'test';
const TEST_PASS = 'test';

test.describe('Agent Skills E2E Test', () => {
  test.setTimeout(120000); // 2 minutes timeout
  let sessionCookie;
  let userId;

  test.beforeAll(async ({ request }) => {
    // Login
    const loginResp = await request.post(`${BASE_URL}/api/auth/login`, {
      data: { username: TEST_USER, password: TEST_PASS }
    });

    const loginData = await loginResp.json();
    userId = loginData.user.id;

    // Get session cookie
    const cookies = loginResp.headers()['set-cookie'];
    sessionCookie = cookies;
  });

  test('1. 创建 session 并注册为 agent，验证 skills 目录创建', async ({ request }) => {
    console.log('\n=== Test 1: 创建 session 并注册 agent ===');

    // Create new session
    const sessionResp = await request.post(`${BASE_URL}/api/sessions`, {
      headers: { Cookie: sessionCookie },
      data: { title: 'E2E 测试 Skill 创建' }
    });
    const session = await sessionResp.json();
    const sessionId = session.id;
    console.log('  ✓ Session created:', sessionId);

    // Send message to create context
    await request.post(`${BASE_URL}/api/chat/message`, {
      headers: { Cookie: sessionCookie },
      data: {
        sessionId,
        message: '我擅长 Rust 编程语言'
      }
    });
    console.log('  ✓ Message sent');

    // Register as agent
    const agentResp = await request.post(`${BASE_URL}/api/agents`, {
      headers: { Cookie: sessionCookie },
      data: { sessionId }
    });
    const agent = await agentResp.json();
    console.log('  ✓ Agent registered:', agent.name);

    // Verify skills directory exists
    const workspaceDir = path.join(
      process.env.HOME || '/Users/chenchaowen',
      '.my-openclaw',
      'workspace',
      userId,
      '.claude',
      'skills',
      agent.name
    );

    const skillsDirExists = fs.existsSync(workspaceDir);
    console.log('  ✓ Skills directory exists:', skillsDirExists);

    const skillMdPath = path.join(workspaceDir, 'SKILL.md');
    const skillMdExists = fs.existsSync(skillMdPath);
    console.log('  ✓ SKILL.md exists:', skillMdExists);

    // Verify SKILL.md content
    if (skillMdExists) {
      const skillContent = fs.readFileSync(skillMdPath, 'utf-8');
      console.log('  ✓ SKILL.md content length:', skillContent.length);

      // Check key elements
      expect(skillContent).toContain(`name: ${agent.name}`);
      expect(skillContent).toContain(`description: ${agent.capabilities}`);
      expect(skillContent).toContain('claude --print');
      expect(skillContent).toContain('agent-calls.jsonl');
      expect(skillContent).toContain('AI');
      expect(skillContent).toContain('prompt');
      expect(skillContent).toContain('echo "<AI根据用户需求构建的prompt>"');

      console.log('  ✓ SKILL.md contains all required elements');
    }

    expect(skillsDirExists).toBe(true);
    expect(skillMdExists).toBe(true);
  });

  test('2. 验证多个 agents 的 skills 都已创建', async ({ request }) => {
    console.log('\n=== Test 2: 验证多个 agents ===');

    // Get all agents
    const agentsResp = await request.get(`${BASE_URL}/api/agents`, {
      headers: { Cookie: sessionCookie }
    });
    const agents = await agentsResp.json();

    console.log('  Total agents:', agents.length);

    // Check each agent has a skill
    const skillsDir = path.join(
      process.env.HOME || '/Users/chenchaowen',
      '.my-openclaw',
      'workspace',
      userId,
      '.claude',
      'skills'
    );

    let skillsCount = 0;
    if (fs.existsSync(skillsDir)) {
      const skillDirs = fs.readdirSync(skillsDir);
      skillsCount = skillDirs.filter(f =>
        fs.statSync(path.join(skillsDir, f)).isDirectory()
      ).length;
    }

    console.log('  Skills created:', skillsCount);
    expect(skillsCount).toBeGreaterThan(0);
  });

  test('3. 注销 agent，如果有同名 agent 则保留，否则删除', async ({ request }) => {
    console.log('\n=== Test 3: 注销 agent ===');

    // Get current agents count
    const agentsBeforeResp = await request.get(`${BASE_URL}/api/agents`, {
      headers: { Cookie: sessionCookie }
    });
    const agentsBefore = await agentsBeforeResp.json();

    // Create new session with unique skill name
    const uniqueSkillName = `测试Skill${Date.now()}`;
    const sessionResp = await request.post(`${BASE_URL}/api/sessions`, {
      headers: { Cookie: sessionCookie },
      data: { title: 'E2E 测试 Skill 删除' }
    });
    const session = await sessionResp.json();
    const sessionId = session.id;

    // Send message
    await request.post(`${BASE_URL}/api/chat/message`, {
      headers: { Cookie: sessionCookie },
      data: {
        sessionId,
        message: `我擅长 ${uniqueSkillName} 技术`
      }
    });

    // Register agent
    const agentResp = await request.post(`${BASE_URL}/api/agents`, {
      headers: { Cookie: sessionCookie },
      data: { sessionId }
    });
    const agent = await agentResp.json();
    console.log('  ✓ Agent registered:', agent.name);

    // Get skills dir before delete
    const skillsDir = path.join(
      process.env.HOME || '/Users/chenchaowen',
      '.my-openclaw',
      'workspace',
      userId,
      '.claude',
      'skills',
      agent.name
    );

    const skillExistsBefore = fs.existsSync(skillsDir);
    console.log('  ✓ Skill exists before delete:', skillExistsBefore);

    // Unregister agent
    await request.delete(`${BASE_URL}/api/agents/by-session/${sessionId}`, {
      headers: { Cookie: sessionCookie }
    });
    console.log('  ✓ Agent unregistered');

    // Verify skill is deleted (because no other agent with same name exists)
    const skillExistsAfter = fs.existsSync(skillsDir);
    console.log('  ✓ Skill exists after delete:', skillExistsAfter);

    expect(skillExistsBefore).toBe(true);
    expect(skillExistsAfter).toBe(false);
  });
});
