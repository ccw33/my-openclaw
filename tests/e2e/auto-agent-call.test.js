"""
E2E Test: Auto Agent Call Feature

Tests:
1. Login
2. Create session
3. Verify CLAUDE.md has mainSessionID and call conventions
4. Create another session and register as agent
5. Verify CLAUDE.md is updated with agent info
6. Send message and check agent-calls.json exists
"""

import os
import json
from playwright.sync_api import sync_playwright

# Test credentials
TEST_USER = "testuser"
TEST_PASS = "testpass123"

BASE_URL = "http://localhost:3000"


def get_sessions_dir():
    """Get sessions directory path"""
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), "sessions", TEST_USER)


def get_data_sessions_dir():
    """Get data sessions directory path"""
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), "server", "data", "sessions", TEST_USER)


def cleanup_test_data():
    """Clean up test data before test"""
    import shutil

    # Clean sessions directory
    sessions_dir = get_sessions_dir()
    if os.path.exists(sessions_dir):
        shutil.rmtree(sessions_dir)

    # Clean data/sessions directory
    data_sessions_dir = get_data_sessions_dir()
    if os.path.exists(data_sessions_dir):
        shutil.rmtree(data_sessions_dir)

    # Clean agents.json
    agents_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "server", "data", "agents.json")
    if os.path.exists(agents_file):
        os.remove(agents_file)

    # Recreate empty agents.json
    with open(agents_file, 'w') as f:
        json.dump({"agents": []}, f)


def test_auto_agent_call():
    """Main test function"""
    print("=== Starting E2E Test: Auto Agent Call ===\n")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()

        try:
            # Step 1: Register a new user
            print("Step 1: Register new user...")
            page.goto(BASE_URL)
            page.wait_for_load_state('networkidle')

            # Click toggle to register
            page.click('#toggle-auth')
            page.wait_for_timeout(500)

            # Fill registration form
            page.fill('#username', TEST_USER)
            page.fill('#password', TEST_PASS)
            page.click('#auth-btn')
            page.wait_for_timeout(2000)
            print("  ✓ User registered\n")

            # Step 2: Create first session (will be agent)
            print("Step 2: Create first session (agent)...")
            page.click('#new-chat-btn')
            page.wait_for_timeout(1000)
            print("  ✓ First session created\n")

            # Get first session ID
            session_items = page.locator('.session-item').all()
            first_session_id = session_items[0].get_attribute('data-session-id')
            print(f"  First session ID: {first_session_id}\n")

            # Step 3: Send message to first session
            print("Step 3: Send message to first session...")
            page.fill('#message-input', '我擅长股票分析')
            page.click('#send-btn')
            page.wait_for_timeout(5000)  # Wait for AI response
            print("  ✓ Message sent\n")

            # Step 4: Register as agent
            print("Step 4: Register as agent...")
            # Find and click agent toggle button
            agent_btn = page.locator('.agent-toggle-btn').first
            agent_btn.click()
            page.wait_for_timeout(3000)  # Wait for agent registration
            print("  ✓ Registered as agent\n")

            # Step 5: Create second session (main session)
            print("Step 5: Create second session (main)...")
            page.click('#new-chat-btn')
            page.wait_for_timeout(1000)
            print("  ✓ Second session created\n")

            # Get second session ID
            session_items = page.locator('.session-item').all()
            second_session_id = session_items[0].get_attribute('data-session-id')
            print(f"  Second session ID: {second_session_id}\n")

            # Step 6: Verify CLAUDE.md content
            print("Step 6: Verify CLAUDE.md content...")
            claude_md_path = os.path.join(get_sessions_dir(), second_session_id, 'CLAUDE.md')
            with open(claude_md_path, 'r') as f:
                claude_md_content = f.read()

            # Check for mainSessionID
            assert second_session_id in claude_md_content, "mainSessionID not found in CLAUDE.md"
            print(f"  ✓ mainSessionID found: {second_session_id}")

            # Check for agent info
            assert '股票分析' in claude_md_content, "Agent info not found in CLAUDE.md"
            print("  ✓ Agent info found in CLAUDE.md")

            # Check for call conventions
            assert '调用约定' in claude_md_content, "Call conventions not found in CLAUDE.md"
            print("  ✓ Call conventions found in CLAUDE.md")
            print()

            # Step 7: Verify agent-calls.json exists
            print("Step 7: Verify agent-calls.json...")
            agent_calls_path = os.path.join(get_sessions_dir(), second_session_id, 'agent-calls.json')
            assert os.path.exists(agent_calls_path), "agent-calls.json not found"

            with open(agent_calls_path, 'r') as f:
                agent_calls = json.load(f)

            assert agent_calls['mainSessionId'] == second_session_id, "mainSessionId mismatch"
            print(f"  ✓ agent-calls.json exists with mainSessionId: {agent_calls['mainSessionId']}")
            print(f"  ✓ calls array is empty: {agent_calls['calls']}")
            print()

            # Step 8: Click on first session and send message (to trigger potential agent call)
            print("Step 8: Test agent call from first session...")

            # Click on first session
            session_items = page.locator('.session-item').all()
            session_items[1].click()
            page.wait_for_timeout(1000)

            # Send a message
            page.fill('#message-input', '你好，我是股票专家')
            page.click('#send-btn')
            page.wait_for_timeout(5000)
            print("  ✓ Message sent to agent session\n")

            # Step 9: Go back to main session and send message that might call agent
            print("Step 9: Send message from main session...")
            session_items = page.locator('.session-item').all()
            session_items[0].click()
            page.wait_for_timeout(1000)

            page.fill('#message-input', '请帮我分析一下这只股票')
            page.click('#send-btn')
            page.wait_for_timeout(10000)  # Wait for AI response
            print("  ✓ Message sent from main session\n")

            # Step 10: Check agent-calls.json again
            print("Step 10: Check agent-calls.json after potential agent call...")
            with open(agent_calls_path, 'r') as f:
                agent_calls_after = json.load(f)

            print(f"  Calls count: {len(agent_calls_after['calls'])}")
            if len(agent_calls_after['calls']) > 0:
                print("  ✓ Agent calls recorded!")
                for call in agent_calls_after['calls']:
                    print(f"    - {call.get('targetAgent', 'unknown')}: {call.get('context', '')}")
            else:
                print("  ℹ No agent calls recorded (expected - requires actual AI to trigger)")

            print("\n=== Test Complete ===")
            print("All basic verifications passed!")

        except Exception as e:
            print(f"\n❌ Test failed: {e}")
            # Take screenshot on failure
            page.screenshot(path='/tmp/test_failure.png')
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    # Clean up before test
    print("Cleaning up test data...")
    cleanup_test_data()
    print("Done.\n")

    # Run test
    test_auto_agent_call()
