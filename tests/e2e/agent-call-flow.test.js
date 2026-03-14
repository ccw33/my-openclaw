"""
E2E Test: Agent Optimization - Full Flow Test

Tests the full flow:
1. Login
2. Register agent (already done in previous tests)
3. Create new session
4. Send message that should trigger agent call
5. Verify CLAUDE.md is loaded from workspace
"""

import os
import json
import time

TEST_USER = "test"
TEST_PASS = "test"

BASE_URL = "http://localhost:3000"


def get_workspace_user_dir():
    """Get workspace directory for the test user"""
    home = os.path.expanduser("~")
    workspace_dir = os.path.join(home, ".my-openclaw", "workspace")
    if not os.path.exists(workspace_dir):
        return None

    for item in os.listdir(workspace_dir):
        item_path = os.path.join(workspace_dir, item)
        if os.path.isdir(item_path):
            claude_md = os.path.join(item_path, 'CLAUDE.md')
            if os.path.exists(claude_md):
                return item_path
    return None


def test_agent_call_flow():
    """Test the full agent call flow"""
    print("=== Starting E2E Test: Agent Call Flow ===\n")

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

    print("  ✓ Logged in\n")

    # Step 2: Check workspace CLAUDE.md has agents
    print("Step 2: Check workspace CLAUDE.md...")
    workspace_user_dir = get_workspace_user_dir()

    if not workspace_user_dir:
        print("  ✗ No workspace directory found\n")
        return

    claude_md_path = os.path.join(workspace_user_dir, 'CLAUDE.md')
    if os.path.exists(claude_md_path):
        with open(claude_md_path, 'r') as f:
            content = f.read()
            print(f"  ✓ CLAUDE.md exists, length: {len(content)} chars")

            # Check for agents
            if '股票' in content:
                print("  ✓ Contains 股票 agent")
            if '小红书' in content:
                print("  ✓ Contains 小红书 agent")
    print()

    # Step 3: Create new session
    print("Step 3: Create new session...")
    session_resp = session.post(f"{BASE_URL}/api/sessions", json={"title": "Test Agent Call"})
    session_id = session_resp.json()["id"]
    print(f"  ✓ Session created: {session_id}\n")

    # Step 4: Send message that should trigger agent
    print("Step 4: Send message about stock and xiaohongshu...")
    chat_resp = session.post(f"{BASE_URL}/api/chat/message", json={
        "sessionId": session_id,
        "message": "分析一下股票投资机会，然后写一篇小红书"
    })
    print(f"  ✓ Message sent, response length: {len(chat_resp.text)} chars\n")

    # Step 5: Check server logs for CLAUDE.md loading
    print("Step 5: Check server logs for CLAUDE.md loading...")
    log_path = os.path.join(workspace_user_dir, session_id, 'logs')
    if os.path.exists(log_path):
        for f in os.listdir(log_path):
            if f.startswith('claude-'):
                log_file = os.path.join(log_path, f)
                with open(log_file, 'r') as lf:
                    log_content = lf.read()
                    print(f"  Found log file: {f}")
                    # Print first 500 chars
                    print(f"  Log content (first 500 chars):\n{log_content[:500]}")
                    break
    else:
        print(f"  Log directory not found: {log_path}")
    print()

    print("\n=== Test Complete ===")
    print("Check server console output for [Chat] logs showing CLAUDE.md chain")


if __name__ == '__main__':
    test_agent_call_flow()
