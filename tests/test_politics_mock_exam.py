import json
import os
import sys
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = r'D:\考研题库网站'
ARTIFACT_DIR = r'C:\Users\Flanagan\.gemini\antigravity\brain\6c02d654-563e-4c6e-8a54-ccd10acb55ec'


def test_politics_mock_exam():
    os.makedirs(ARTIFACT_DIR, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        # Check laptop viewport first (matches user's screenshot height constraints)
        page = browser.new_page(viewport={'width': 1366, 'height': 768})
        console_errors = []
        page_errors = []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda err: page_errors.append(str(err)))

        url = f"file:///{BASE_DIR.replace(os.sep, '/')}/study.html?subject=politics"
        page.goto(url, wait_until='networkidle')
        page.wait_for_timeout(700)
        page.evaluate('() => localStorage.clear()')
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(700)

        # Switch to 27模拟卷 -> 肖秀荣八套卷 -> 第1套
        page.click('#trigWb')
        page.wait_for_timeout(200)
        page.locator('#panelWb .title-option', has_text='27模拟卷').click()
        page.wait_for_timeout(400)

        # 1. Verify panel sits right below #qnavContainer inside #practiceSidebar and fits viewport
        panel = page.locator('#politicsMockExamPanel')
        assert panel.is_visible(), 'politicsMockExamPanel should be visible'
        assert page.locator('#practiceSidebar.politics-sidebar-compact').count() == 1

        layout = page.evaluate("""() => {
            const qnav = document.getElementById('qnavContainer').getBoundingClientRect();
            const mock = document.getElementById('politicsMockExamPanel').getBoundingClientRect();
            const sb = document.getElementById('practiceSidebar').getBoundingClientRect();
            return {
                qnavTop: qnav.top, qnavBottom: qnav.bottom,
                mockTop: mock.top, mockBottom: mock.bottom, mockHeight: mock.height,
                sbTop: sb.top, sbBottom: sb.bottom, sbWidth: sb.width,
                mockOverflowX: document.getElementById('politicsMockExamPanel').scrollWidth > document.getElementById('politicsMockExamPanel').clientWidth,
                vh: window.innerHeight
            };
        }""")
        print(f'   [1366x768] idle 布局几何: qnavBottom={layout["qnavBottom"]:.0f}, mockTop={layout["mockTop"]:.0f}, mockBottom={layout["mockBottom"]:.0f}, vh={layout["vh"]}')
        assert layout['mockTop'] > layout['qnavBottom'], 'Panel should appear below #qnavContainer'
        assert not layout['mockOverflowX'], 'No horizontal overflow inside mock panel'
        assert layout['mockBottom'] <= layout['vh'] + 5, f'Idle panel overflows laptop viewport bottom: {layout}'

        # Screenshot idle state
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'politics_mock_exam_idle_1366.png'))

        # Verify max score = 50 and presets work
        assert '满分 50分' in panel.text_content()
        page.locator('#politicsMockExamPanel .pm-preset-btn', has_text='35分').click()
        assert page.locator('#politicsMockExamPanel .pm-preset-btn.is-active').text_content() == '35分'

        # 2. Start exam!
        page.locator('#politicsMockExamPanel .pm-start-btn').click()
        page.wait_for_timeout(300)

        assert page.locator('#politicsMockExamPanel .pm-live-badge').is_visible()
        assert not page.locator('#solutionArea.show').count(), 'Solution area must be hidden during active exam'

        # Check countdown ticks down
        t1 = page.locator('#politicsMockExamPanel .pm-countdown-val').text_content()
        page.wait_for_timeout(2200)
        t2 = page.locator('#politicsMockExamPanel .pm-countdown-val').text_content()
        print(f'   倒计时测试: {t1} -> {t2}')
        assert t1 != t2, f'Countdown did not tick: {t1} vs {t2}'

        # Answer Q1 correctly (A), Q2 wrongly (B, real answer D), Q17 multi correctly (AB), Q18 multi partially (A)
        page.locator('#questionTextCard .q-choice-item[data-choice="A"]').click()
        page.locator('#qnav button').nth(1).click()  # Q2
        page.wait_for_timeout(150)
        page.locator('#questionTextCard .q-choice-item[data-choice="B"]').click()

        # Verify returning to Q1 keeps A selected!
        page.locator('#qnav button').nth(0).click()
        page.wait_for_timeout(150)
        assert page.locator('#questionTextCard .q-choice-item[data-choice="A"].is-selected').count() == 1, 'Q1 selection should persist across question switches'

        # Answer Q17 (single/multi check: ans=AB) and Q18 (ans!=A, partial)
        q17_ans = page.evaluate('() => window.POLITICS_CHAPTERS.find(c => c.id === "pol_mock_mock27_xxr_1").questions[16].answer')
        page.locator('#qnav button').nth(16).click()
        page.wait_for_timeout(150)
        for letter in q17_ans:
            page.locator(f'#questionTextCard .q-choice-item[data-choice="{letter}"]').click()

        page.locator('#qnav button').nth(17).click()
        page.wait_for_timeout(150)
        page.locator('#questionTextCard .q-choice-item[data-choice="A"]').click()

        assert page.locator('#politicsMockExamPanel .pm-answered-stat').text_content() == '已答 4/33 题'
        assert page.locator('#qnav button.mock-answered').count() == 4
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'politics_mock_exam_running_1366.png'))

        # 3. Finish exam & verify auto-grading (1 single + 1 multi = 3 points / 50)
        page.locator('#politicsMockExamPanel .pm-finish-btn').click()
        page.wait_for_timeout(400)

        banner_txt = page.locator('#politicsMockExamPanel .pm-result-banner').text_content()
        print(f'   交卷结果卡片: {banner_txt}')
        assert '3分' in banner_txt, f'Expected score 3分, got {banner_txt}'
        assert '满分 50分' in banner_txt
        assert '单1/16 · 多1/17' in banner_txt

        # Verify answer card circles count: 33 total -> 2 correct, 2 wrong, 29 unanswered
        assert page.locator('#politicsMockExamPanel .pm-circle-btn').count() == 33
        assert page.locator('#politicsMockExamPanel .pm-circle-btn.is-correct').count() == 2
        assert page.locator('#politicsMockExamPanel .pm-circle-btn.is-wrong').count() == 2
        assert page.locator('#politicsMockExamPanel .pm-circle-btn.is-unanswered').count() == 29

        # Test larger desktop viewport (1440x900) screenshot of Answer Card Result UI
        page.set_viewport_size({'width': 1440, 'height': 900})
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'politics_mock_exam_finished_1440.png'))

        # Click wrong circle #2 in 答题卡 -> should jump to Q2 and auto-open solution card!
        page.locator('#politicsMockExamPanel .pm-circle-btn[data-qidx="1"]').click()
        page.wait_for_timeout(300)
        assert page.locator('#solutionArea.show').count() == 1, 'Clicking circle in answer card must open solution'
        grade_msg = page.locator('.politics-grade-result').text_content()
        print(f'   跳转第2题错题态: {grade_msg}')
        assert '模考答错' in grade_msg

        # Verify history persisted across reload
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(600)
        history_txt = page.locator('#politicsMockExamPanel .pm-history-box').text_content()
        print(f'   刷新后读取个人记录: {history_txt}')
        assert '3/50分' in history_txt

        # Click '查看' on saved history -> restores finished answer card!
        page.locator('#politicsMockExamPanel .pm-history-view-btn').first.click()
        page.wait_for_timeout(300)
        assert page.locator('#politicsMockExamPanel .pm-answer-grid').is_visible()
        assert page.locator('#politicsMockExamPanel .pm-circle-btn.is-correct').count() == 2

        # Verify clicking '重新答题' resets to idle cleanly (keeping history)
        page.locator('#politicsMockExamPanel .pm-btn-retry').click()
        page.wait_for_timeout(300)
        assert page.locator('#politicsMockExamPanel .pm-start-btn').is_visible()
        assert page.locator('#politicsMockExamPanel .pm-history-row').count() == 1

        # Verify switching to Math hides mock panel & restores non-compact sidebar
        page.click('[data-focus-action="switch"]')
        page.wait_for_timeout(200)
        page.locator('#subjectOverlay .subject-option[data-subject="shu1"]').click()
        page.wait_for_timeout(500)
        assert page.locator('#politicsMockExamPanel').is_hidden()
        assert page.locator('#practiceSidebar.politics-sidebar-compact').count() == 0

        # Switch back to Politics -> 27模拟卷 to test dark mode screenshot too
        page.click('[data-focus-action="switch"]')
        page.wait_for_timeout(200)
        page.locator('#subjectOverlay .subject-option[data-subject="politics"]').click()
        page.wait_for_timeout(500)
        assert page.locator('#politicsMockExamPanel').is_visible()
        page.evaluate("() => document.body.classList.add('dark-mode')")
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'politics_mock_exam_dark_1440.png'))

        real_errs = [e for e in console_errors if not any(x in e for x in ('favicon', 'ERR_FILE_NOT_FOUND'))]
        assert not real_errs, f'Console errors: {real_errs}'
        assert not page_errors, f'Page errors: {page_errors}'

        browser.close()

    print('✅ 政治模考计时、50分制自动判分、答题卡与历史记录 E2E 测试全部通过！')


if __name__ == '__main__':
    test_politics_mock_exam()
