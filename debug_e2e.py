#!/usr/bin/env python3
"""Debug E2E test script to identify issues"""

from playwright.sync_api import sync_playwright
import json
import os

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # Navigate to app
        page.goto('http://localhost:3000')
        page.wait_for_load_state('networkidle')

        print("=== Page loaded ===")

        # Register a new user
        timestamp = int(os.urandom(8).hex(), 16)
        username = f"testuser{timestamp}"
        password = 'testpass123'

        # Click register button
        page.click('text=注册')
        print("Clicked 注册 button")

        # Fill form
        page.fill('input[type="text"]', username)
        page.fill('input[type="password"]', password)
        print(f"Filled form: {username}")

        # Submit
        page.click('button[type="submit"]')
        print("Clicked submit")

        # Wait for login
        try:
            page.wait_for_selector('#logout-btn', timeout=10000)
            print("Logged in successfully")
        except Exception as e:
            print(f"Login failed: {e}")
            page.screenshot(path='/tmp/debug_login_failed.png')
            browser.close()
            return

        # Take screenshot of main page
        page.screenshot(path='/tmp/debug_main_page.png')
        print("Screenshot saved")

        # Send first message
        test_message = '帮我写一个计算器'
        page.fill('textarea', test_message)
        print(f"Filled message: {test_message}")

        # Click send button
        page.click('#send-btn')
        print("Clicked send button")

        # Wait for response
        page.wait_for_timeout(5000)

        # Take screenshot after send
        page.screenshot(path='/tmp/debug_after_send.png')
        print("Screenshot after send saved")

        # Check console errors
        console_logs = []
        page.on("console", lambda msg: console_logs.append(msg.text))
        page.wait_for_timeout(1000)

        print("\n=== Console logs ===")
        for log in console_logs:
            print(log)

        # Check if sessions were created
        data_sessions_path = '/Users/chenchaowen/Desktop/Project/my-openclaw/server/data/sessions'
        if os.path.exists(data_sessions_path):
            user_dirs = os.listdir(data_sessions_path)
            print(f"\n=== Session data dirs: {user_dirs}")

            if user_dirs:
                user_dir = os.path.join(data_sessions_path, user_dirs[0])
                session_files = [f for f in os.listdir(user_dir) if f.endswith('.json')]
                print(f"Session files: {session_files}")

                if session_files:
                    session_path = os.path.join(user_dir, session_files[0])
                    with open(session_path, 'r') as f:
                        session_data = json.load(f)
                    print(f"Session data: {json.dumps(session_data, indent=2, ensure_ascii=False)}")

        # Check project directories
        sessions_path = '/Users/chenchaowen/Desktop/Project/my-openclaw/sessions'
        if os.path.exists(sessions_path):
            user_dirs = os.listdir(sessions_path)
            print(f"\n=== Project dirs: {user_dirs}")
        else:
            print(f"\n=== Project directory does NOT exist: {sessions_path}")

        browser.close()
        print("\n=== Done ===")

if __name__ == '__main__':
    main()
