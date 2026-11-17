import json
import os
import sys
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = r'D:\考研题库网站'
ARTIFACT_DIR = r'C:\Users\Flanagan\.gemini\antigravity\brain\6c02d654-563e-4c6e-8a54-ccd10acb55ec'


def verify_xiao8_dataset():
    json_path = os.path.join(BASE_DIR, 'data', 'politics', 'xiao8_27.json')
    js_path = os.path.join(BASE_DIR, 'js', 'politics-xiao8-chapters.js')
    assert os.path.exists(json_path), f'Missing {json_path}'
    assert os.path.exists(js_path), f'Missing {js_path}'

    with open(json_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    assert data['total_papers'] == 8
    assert data['total_questions'] == 264
    assert data['answered_questions'] == 264
    assert len(data['chapters']) == 8

    # Check zero ID collision across all politics banks
    other_ids = set()
    for other_name in ('xiao1000.json', 'real_exams.json', 'mocks_27.json'):
        other_path = os.path.join(BASE_DIR, 'data', 'politics', other_name)
        if os.path.exists(other_path):
            with open(other_path, 'r', encoding='utf-8') as of:
                od = json.load(of)
            for ch in od.get('chapters', []):
                for q in ch.get('questions', []):
                    if q.get('id') is not None:
                        other_ids.add(q['id'])

    seen_ids = set()
    for s_idx, ch in enumerate(data['chapters'], 1):
        assert ch['series'] == '肖秀荣八套卷'
        assert ch['qCount'] == 33 and len(ch['questions']) == 33
        for q_idx, q in enumerate(ch['questions'], 1):
            assert q['no'] == q_idx
            assert q['id'] not in seen_ids and q['id'] not in other_ids
            seen_ids.add(q['id'])
            assert q['stem']
            assert sorted(q['choices'].keys()) == ['A', 'B', 'C', 'D']
            if q_idx <= 16:
                assert q['type'] == 'single' and len(q['answer']) == 1
            else:
                assert q['type'] == 'multi' and len(q['answer']) >= 2
            assert q['analysis'].startswith('【简析】')

    print(f'✅ 数据完整性校验通过：8套卷 {len(seen_ids)} 题（无 ID 冲突，全部含题干/四选项/标答/详解）')


def test_politics_xiao8_e2e():
    verify_xiao8_dataset()

    screenshots_dir = os.path.join(BASE_DIR, 'tests', 'screenshots')
    os.makedirs(screenshots_dir, exist_ok=True)
    os.makedirs(ARTIFACT_DIR, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width': 1440, 'height': 920})

        console_errors = []
        page_errors = []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda err: page_errors.append(str(err)))

        study_url = f"file:///{BASE_DIR.replace(os.sep, '/')}/study.html?subject=politics"
        page.goto(study_url, wait_until='networkidle')
        page.wait_for_timeout(800)

        # Clear persisted state for clean E2E test run
        page.evaluate('() => localStorage.clear()')
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(800)

        # 1. Switch to 27模拟卷 -> 肖秀荣八套卷
        page.click('#trigWb')
        page.wait_for_timeout(200)
        page.locator('#panelWb .title-option', has_text='27模拟卷').click()
        page.wait_for_timeout(400)

        subj_txt = page.locator('#txtSubj').text_content().strip()
        print(f'   点击 27模拟卷 后默认系列: {subj_txt}')
        assert subj_txt == '肖秀荣八套卷', f'Expected default series 肖秀荣八套卷, got {subj_txt}'

        page.click('#trigChapter')
        page.wait_for_timeout(200)
        xxr_chapters = page.locator('#panelChapter .title-option').all_text_contents()
        print(f'   肖秀荣八套卷章节 ({len(xxr_chapters)}): {xxr_chapters}')
        assert len(xxr_chapters) == 8

        # 2. Verify Set 1 Q1 (Single-choice grading + solution display)
        page.locator('#panelChapter .title-option', has_text='第1套').first.click()
        page.wait_for_timeout(500)
        nav_btns = page.locator('#qnav button')
        assert nav_btns.count() == 33, f'Expected 33 nav buttons, got {nav_btns.count()}'

        stem1 = page.locator('#questionTextCard .q-stem').text_content()
        assert '竹外桃花三两枝' in stem1
        page.locator('#questionTextCard .q-choice-item[data-choice="A"]').click()
        page.locator('.politics-grade-submit').click()
        page.wait_for_timeout(200)
        grade1 = page.locator('.politics-grade-result').text_content()
        assert '✅ 回答正确' in grade1, f'Unexpected grade1: {grade1}'

        page.click('#btnToggle')
        page.wait_for_timeout(300)
        sol1 = page.locator('#solutionTextCard').text_content()
        assert '正确答案A' in sol1.replace(' ', '') and '联系具有普遍性' in sol1

        shot_s1q1 = os.path.join(ARTIFACT_DIR, 'politics_xiao8_s1q1_live.png')
        page.screenshot(path=shot_s1q1, full_page=False)

        # 3. Verify Set 3 Q7 (circled items ①②③④ + horizontal options)
        page.click('#trigChapter')
        page.wait_for_timeout(200)
        page.locator('#panelChapter .title-option', has_text='第3套').first.click()
        page.wait_for_timeout(400)
        nav_btns.nth(6).click()  # Q7 (0-indexed 6)
        page.wait_for_timeout(300)
        stem37 = page.locator('#questionTextCard .q-stem').text_content()
        opt37_a = page.locator('#questionTextCard .q-choice-item[data-choice="A"] .choice-text').text_content()
        assert '①' in stem37 and '④' in stem37 and '①②③' in opt37_a

        # 4. Verify Set 5 Q4 & Set 7 Q3 stacked fraction m/v reconstruction
        page.click('#trigChapter')
        page.wait_for_timeout(200)
        page.locator('#panelChapter .title-option', has_text='第5套').first.click()
        page.wait_for_timeout(400)
        nav_btns.nth(3).click()
        page.wait_for_timeout(200)
        page.click('#btnToggle')
        page.wait_for_timeout(200)
        ana54 = page.locator('.sol-analysis-content').text_content()
        assert 'm/v' in ana54, f'Fraction m/v missing in S5Q4 analysis: {ana54}'

        # 5. Verify Set 6 Q16 clean Option D (no section header leak)
        page.click('#trigChapter')
        page.wait_for_timeout(200)
        page.locator('#panelChapter .title-option', has_text='第6套').first.click()
        page.wait_for_timeout(400)
        nav_btns.nth(15).click()
        page.wait_for_timeout(200)
        opt616_d = page.locator('#questionTextCard .q-choice-item[data-choice="D"] .choice-text').text_content()
        assert opt616_d.strip() == '统筹发展和安全', f'Unexpected S6Q16 Option D: {opt616_d}'

        # 6. Verify Set 8 Q33 multi-choice, grading, and mastery marking
        page.click('#trigChapter')
        page.wait_for_timeout(200)
        page.locator('#panelChapter .title-option', has_text='第8套').first.click()
        page.wait_for_timeout(400)
        nav_btns.nth(32).click()  # Q33
        page.wait_for_timeout(300)
        badge = page.locator('#questionTextCard .q-type-badge').text_content()
        assert badge.strip() == '多选题'

        for ch_key in ('A', 'B', 'C', 'D'):
            page.locator(f'#questionTextCard .q-choice-item[data-choice="{ch_key}"]').click()
        page.locator('.politics-grade-submit').click()
        page.wait_for_timeout(200)
        grade833 = page.locator('.politics-grade-result').text_content()
        assert '✅ 回答正确' in grade833, f'Unexpected grade833: {grade833}'

        page.click('#btnToggle')
        page.wait_for_timeout(200)
        ana833 = page.locator('.sol-analysis-content').text_content()
        assert '不搞双重标准' in ana833

        shot_s8q33 = os.path.join(ARTIFACT_DIR, 'politics_xiao8_s8q33_live.png')
        page.screenshot(path=shot_s8q33, full_page=False)

        # 7. Check index.html loads cleanly too
        index_url = f"file:///{BASE_DIR.replace(os.sep, '/')}/index.html"
        page.goto(index_url, wait_until='networkidle')
        page.wait_for_timeout(600)

        real_console_errs = [e for e in console_errors if not any(x in e for x in ('favicon', 'ERR_FILE_NOT_FOUND'))]
        assert not real_console_errs, f'Console errors: {real_console_errs}'
        assert not page_errors, f'Page errors: {page_errors}'

        browser.close()

    print('✅ 27肖秀荣八套卷 E2E 浏览器全链路验证全部通过 (0 errors)！')


if __name__ == '__main__':
    test_politics_xiao8_e2e()
