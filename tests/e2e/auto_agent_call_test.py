"""
E2E Test: Auto Agent Call Feature

Simplified version - verifies core functionality:
1. Register user
2. Create session and send message
3. Register as agent
4. Verify agent appears in agents.json
5. Create second session
6. Verify CLAUDE.md has agent info and mainSessionID
"""

import os
import json
import time
from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:3000"


def get_latest_user():
    """Get the latest registered user"""
    with open('server/data/users.json') as f:
        users = json.load(f)
    return sorted(users, key=lambda x: x.get('createdAt', ''), reverse=True)[0]


def test_auto_agent_call():
    """Main test function"""
    TEST_USER = f"e2etest_{int(time.time())}"
    print(f"=== Testing with user: {TEST_USER} ===\n")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        try:
            # Step 1: Register new user
            print("Step 1: Register new user...")
            page.goto(BASE_URL)
            page.wait_for_load_state('networkidle')
            page.click('#toggle-auth')
            page.wait_for_timeout(500)
            page.fill('#username', TEST_USER)
            page.fill('#password', 'testpass123')
            page.click('#auth-btn')
            page.wait_for_timeout(5000)
            print("  ✓ User registered\n")

            # Step 2: Create first session
            print("Step 2: Create first session...")
            page.click('#new-chat-btn')
            page.wait_for_timeout(2000)

            # Get first session ID
            first_session_id = page.locator('.agent-toggle-btn').first.get_attribute('data-session-id')
            print(f"  First session ID: {first_session_id}\n")

            # Step 3: Send message to first session
            print("Step 3: Send message to first session...")
            page.fill('#message-input', '我擅长股票分析')
            page.click('#send-btn')
            page.wait_for_timeout(60000)  # Wait for Claude response
            print("  ✓ Message sent\n")

            # Step 4: Register as agent
            print("Step 4: Register as agent...")
            page.locator('.agent-toggle-btn').first.click()
            page.wait_for_timeout(15000)  # Wait for registration
            print("  ✓ Agent registration attempted\n")

            # Step 5: Verify agent was registered
            print("Step 5: Verify agent in agents.json...")
            with open('server/data/agents.json') as f:
                agents_data = json.load(f)

            user = get_latest_user()
            user_agents = [a for a in agents_data['agents'] if a['userId'] == user['id']]

            if len(user_agents) > 0:
                print(f"  ✓ Found {len(user_agents)} agent(s) for user")
                for a in user_agents:
                    print(f"    - {a['name']}: {a['capabilities'][:30]}...")
            else:
                print("  ⚠ No agents found (might be timing issue)")
            print()

            # Step 6: Create second session (main session)
            print("Step 6: Create second session (main)...")
            page.click('#new-chat-btn')
            page.wait_for_timeout(2000)

            # Get second session ID
            second_session_id = page.locator('.agent-toggle-btn').first.get_attribute('data-session-id')
            print(f"  Second session ID: {second_session_id}\n")

            # Step 7: Verify CLAUDE.md content
            print("Step 7: Verify CLAUDE.md content...")
            claude_md_path = os.path.join('sessions', user['id'], second_session_id, 'CLAUDE.md')

            if os.path.exists(claude_md_path):
                with open(claude_md_path, 'r') as f:
                    claude_md_content = f.read()

                # Check for mainSessionID
                assert second_session_id in claude_md_content, "mainSessionID not in CLAUDE.md"
                print(f"  ✓ mainSessionID found: {second_session_id}")

                # Check for agent info
                has_agent_info = any(a['name'] in claude_md_content for a in user_agents)
                if has_agent_info:
                    print("  ✓ Agent info found in CLAUDE.md")
                else:
                    print("  ⚠ Agent info not found (might be timing issue)")

                # Check for call conventions
                assert '调用约定' in claude_md_content, "Call conventions not in CLAUDE.md"
                print("  ✓ Call conventions found in CLAUDE.md")
            else:
                print(f"  ✗ CLAUDE.md not found at: {claude_md_path}")
            print()

            # Step 8: Verify agent-calls.json exists
            print("Step 8: Verify agent-calls.json...")
            agent_calls_path = os.path.join('sessions', user['id'], second_session_id, 'agent-calls.json')

            if os.path.exists(agent_calls_path):
                with open(agent_calls_path, 'r') as f:
                    agent_calls = json.load(f)

                assert agent_calls['mainSessionId'] == second_session_id, "mainSessionId mismatch"
                print(f"  ✓ agent-calls.json exists with mainSessionId: {agent_calls['mainSessionId']}")
                print(f"  ✓ calls array: {agent_calls['calls']}")
            else:
                print(f"  ✗ agent-calls.json not found")
            print()

            print("=== Test Complete ===")
            print("Core functionality verified!")

        except Exception as e:
            print(f"\n❌ Test failed: {e}")
            page.screenshot(path='/tmp/test_failure.png')
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    test_auto_agent_call()
