"""
E2E Test: Agent Skills 架构测试

Tests:
1. Login
2. Create session
3. Register as agent
4. Verify workspace/{userId}/.claude/skills/{agent-name}/SKILL.md exists
5. Verify SKILL.md contains correct content
6. Unregister agent and verify skill is deleted
"""

import os
import json
import shutil

TEST_USER = "test"
TEST_PASS = "test"
BASE_URL = "http://localhost:3000"


def get_workspace_dir():
    """Get workspace directory path"""
    home = os.path.expanduser("~")
    return os.path.join(home, ".my-openclaw", "workspace")


def get_workspace_user_dir():
    """Get workspace directory for the test user"""
    workspace_dir = get_workspace_dir()
    if not os.path.exists(workspace_dir):
        return None

    for item in os.listdir(workspace_dir):
        item_path = os.path.join(workspace_dir, item)
        if os.path.isdir(item_path):
            claude_md = os.path.join(item_path, 'CLAUDE.md')
            if os.path.exists(claude_md):
                return item_path
    return None


def test_agent_skills():
    """Main test function"""
    print("=== Starting E2E Test: Agent Skills ===\n")

    import requests

    session = requests.Session()

    # Step 1: Login
    print("Step 1: Login...")
    login_resp = session.post(f"{BASE_URL}/api/auth/login", json={
        "username": TEST_USER,
        "password": TEST_PASS
    })

    if login_resp.status_code != 200:
        session.post(f"{BASE_URL}/api/auth/register", json={
            "username": TEST_USER,
            "password": TEST_PASS
        })
        login_resp = session.post(f"{BASE_URL}/api/auth/login", json={
            "username": TEST_USER,
            "password": TEST_PASS
        })

    user_id = login_resp.json()["user"]["id"]
    print(f"  ✓ Logged in (userId: {user_id})\n")

    # Step 2: Create session
    print("Step 2: Create session...")
    session_resp = session.post(f"{BASE_URL}/api/sessions", json={"title": "Test Agent Skills"})
    session_id = session_resp.json()["id"]
    print(f"  ✓ Session created: {session_id}\n")

    # Step 3: Send a message to create context
    # Use unique skill name to ensure it gets deleted
    import time
    unique_skill = f"测试Skill{time.time()}"
    print("Step 3: Send message...")
    chat_resp = session.post(f"{BASE_URL}/api/chat/message", json={
        "sessionId": session_id,
        "message": f"我擅长 {unique_skill} 技术"
    })
    print("  ✓ Message sent\n")

    # Step 4: Register as agent
    print("Step 4: Register as agent...")
    agent_resp = session.post(f"{BASE_URL}/api/agents", json={
        "sessionId": session_id
    })

    if agent_resp.status_code != 200:
        print(f"  ✗ Failed: {agent_resp.text}\n")
        return

    agent_data = agent_resp.json()
    agent_name = agent_data["name"]
    agent_session_id = agent_data["sessionId"]
    print(f"  ✓ Registered as agent: {agent_name}\n")

    # Step 5: Verify workspace directory
    print("Step 5: Find workspace directory...")
    workspace_user_dir = get_workspace_user_dir()

    if not workspace_user_dir:
        print("  ✗ Could not find workspace directory\n")
        return

    print(f"  ✓ Found workspace: {workspace_user_dir}\n")

    # Step 6: Verify .claude/skills/{agent-name}/SKILL.md exists
    print("Step 6: Verify skills directory...")
    skills_dir = os.path.join(workspace_user_dir, '.claude', 'skills', agent_name)

    assert os.path.exists(skills_dir), f"Skills directory not found at {skills_dir}"
    print(f"  ✓ Skills directory exists: {skills_dir}\n")

    # Step 7: Verify SKILL.md content
    print("Step 7: Verify SKILL.md content...")
    skill_md_path = os.path.join(skills_dir, 'SKILL.md')

    assert os.path.exists(skill_md_path), f"SKILL.md not found at {skill_md_path}"

    with open(skill_md_path, 'r') as f:
        skill_content = f.read()

    # Check key elements
    assert f"name: {agent_name}" in skill_content, "name not found in SKILL.md"
    assert "claude --print" in skill_content, "claude command not found"
    assert "agent-calls.jsonl" in skill_content, "agent-calls.jsonl not found"
    assert agent_session_id in skill_content, "agent sessionId not found"

    print(f"  ✓ SKILL.md exists and contains all required elements")
    print(f"    - name: {agent_name}")
    print(f"    - sessionId: {agent_session_id}")
    print(f"    - claude --print: found")
    print(f"    - agent-calls.jsonl: found")
    print()

    # Step 8: Unregister agent
    print("Step 8: Unregister agent...")
    unreg_resp = session.delete(f"{BASE_URL}/api/agents/by-session/{session_id}")

    if unreg_resp.status_code != 200:
        print(f"  ✗ Failed: {unreg_resp.text}\n")
        return

    print("  ✓ Agent unregistered\n")

    # Step 9: Verify skill is deleted
    print("Step 9: Verify skill is deleted...")
    skill_exists_after = os.path.exists(skills_dir)

    assert not skill_exists_after, f"Skill directory still exists at {skills_dir}"
    print("  ✓ Skill deleted successfully\n")

    print("\n=== Test Complete ===")
    print("All verifications passed!")
    print("\nNew architecture verified:")
    print("  1. workspace/{userId}/.claude/skills/{agent-name}/SKILL.md created")
    print("  2. SKILL.md contains agent info and call commands")
    print("  3. Skill deleted when agent is unregistered")


if __name__ == '__main__':
    test_agent_skills()
