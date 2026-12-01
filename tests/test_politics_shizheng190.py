import json
import os
import sys
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = r'D:\考研题库网站'
ARTIFACT_DIR = r'C:\Users\Flanagan\.gemini\antigravity\brain\6c02d654-563e-4c6e-8a54-ccd10acb55ec'

FORBIDDEN_SUBSTRINGS = (
    '研大', '1931637888', '公众号', '背诵手册', '习题190',
    '纳人', '进人', '深人', '注人', '融人', '迈人', '列人', '嵌人', '投人', '收人',
    '不解奋斗', '栖牲', '滤沱', '会唔', '一—', '一一', '22026', '威镊', '福社',
    '函待', '叮瞩', '壁画', '引引领', '全覆盖盖', '\x00', '\ufffd',
)


def verify_shizheng190_dataset():
    json_path = os.path.join(BASE_DIR, 'data', 'politics', 'shizheng190_27.json')
    js_path = os.path.join(BASE_DIR, 'js', 'politics-shizheng190-chapters.js')
    assert os.path.exists(json_path), f'Missing {json_path}'
    assert os.path.exists(js_path), f'Missing {js_path}'

    with open(json_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    assert data['total_chapters'] == 4, f"Expected 4 chapters, got {data['total_chapters']}"
    assert data['total_questions'] == 193, f"Expected 193 total questions, got {data['total_questions']}"
    assert data['answered_questions'] == 193, f"Expected 193 answered questions, got {data['answered_questions']}"

    chapters = data['chapters']
    assert len(chapters) == 4, f'Expected 4 chapters, got {len(chapters)}'
    single_total = sum(1 for ch in chapters for q in ch['questions'] if q['type'] == 'single')
    multi_total = sum(1 for ch in chapters for q in ch['questions'] if q['type'] == 'multi')
    assert single_total == 46, f'Expected 46 single questions, got {single_total}'
    assert multi_total == 147, f'Expected 147 multi questions, got {multi_total}'
    expected_codes = ['sz190-single-1-46', 'sz190-multi-1-50', 'sz190-multi-51-100', 'sz190-multi-101-147']
    expected_counts = [46, 50, 50, 47]
    assert [c['code'] for c in chapters] == expected_codes
    assert [len(c['questions']) for c in chapters] == expected_counts

    # Check zero ID collision across all other politics JSON banks
    other_ids = set()
    for other_name in ('xiao1000.json', 'real_exams.json', 'mocks_27.json', 'xiao8_27.json'):
        other_path = os.path.join(BASE_DIR, 'data', 'politics', other_name)
        if os.path.exists(other_path):
            with open(other_path, 'r', encoding='utf-8') as of:
                od = json.load(of)
            for ch in od.get('chapters', []):
                for q in ch.get('questions', []):
                    if q.get('id') is not None:
                        other_ids.add(q['id'])

    seen_ids = set()
    expected_id = 271001
    for idx, ch in enumerate(chapters):
        expected_type = 'single' if idx == 0 else 'multi'
        for q in ch['questions']:
            qid = q['id']
            assert qid == expected_id, f'Expected sequential ID {expected_id}, got {qid}'
            expected_id += 1
            assert qid not in seen_ids and qid not in other_ids, f'ID collision: {qid}'
            seen_ids.add(qid)

            assert q['type'] == expected_type
            assert q['stem'] and q['stem'].strip()
            assert sorted(q['choices'].keys()) == ['A', 'B', 'C', 'D']
            for k in ('A', 'B', 'C', 'D'):
                assert q['choices'][k] and q['choices'][k].strip(), f'Empty choice {k} in Q{qid}'

            ans = q['answer']
            if expected_type == 'single':
                assert len(ans) == 1 and ans in 'ABCD', f'Invalid single answer {ans} in Q{qid}'
            else:
                assert len(ans) >= 2 and all(c in 'ABCD' for c in ans), f'Invalid multi answer {ans} in Q{qid}'

            ana = q['analysis']
            assert ana.startswith('【参考答案】') and '【简析】' in ana, f'Invalid analysis header in Q{qid}'

            joined = (q['stem'] + '\n' + '\n'.join(q['choices'].values()) + '\n' + ana).replace('促进人', '')
            for bad in FORBIDDEN_SUBSTRINGS:
                assert bad not in joined, f'Forbidden substring {bad!r} in Q{qid}'

    assert expected_id - 1 == 271193
    print(f'✅ 数据集完整性校验通过：4 章节共 {len(seen_ids)} 题（单选 46 + 多选 147，ID 271001..271193，0 冲突，0 违禁词）')


def test_politics_shizheng190_e2e():
    verify_shizheng190_dataset()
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
        page.wait_for_timeout(700)

        page.evaluate('() => localStorage.clear()')
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(700)

        # 1. Switch to 肖秀荣时政190题
        page.click('#trigWb')
        page.wait_for_timeout(200)
        wb_options = page.locator('#panelWb .title-option').all_text_contents()
        assert any('肖秀荣时政190题' in t for t in wb_options), f'Missing 时政190 in wb options: {wb_options}'
        page.locator('#panelWb .title-option', has_text='肖秀荣时政190题').click()
        page.wait_for_timeout(400)

        # Single-subject wb should auto-hide #ddSubj
        dd_subj_visible = page.locator('#ddSubj').is_visible()
        assert not dd_subj_visible, '#ddSubj should be hidden for single-subject 肖秀荣时政190题'

        # Verify 4 chapters in #panelChapter
        page.click('#trigChapter')
        page.wait_for_timeout(200)
        ch_texts = [t.strip() for t in page.locator('#panelChapter .title-option').all_text_contents()]
        expected_ch_names = [
            '单选题（第1-46题）',
            '多选题（第1-50题）',
            '多选题（第51-100题）',
            '多选题（第101-147题）',
        ]
        for name in expected_ch_names:
            assert any(name in t for t in ch_texts), f'Missing chapter {name} in {ch_texts}'

        # 2. Chapter 1: 单选题（第1-46题）
        page.locator('#panelChapter .title-option', has_text='单选题（第1-46题）').click()
        page.wait_for_timeout(500)
        nav_btns = page.locator('#qnav button')
        assert nav_btns.count() == 46, f'Expected 46 nav buttons, got {nav_btns.count()}'
        assert nav_btns.nth(0).text_content().strip() == '单1'
        assert nav_btns.nth(45).text_content().strip() == '单46'

        mock_panel = page.locator('#politicsMockExamPanel')
        assert mock_panel.is_visible(), '#politicsMockExamPanel should be visible'
        assert '满分 46分' in mock_panel.text_content(), f'Unexpected mock panel text: {mock_panel.text_content()}'

        # Q1 verification + grading + analysis
        stem1 = page.locator('#questionTextCard .q-stem').text_content()
        assert '庆祝中国共产党成立105周年大会' in stem1
        page.locator('#questionTextCard .q-choice-item[data-choice="A"]').click()
        page.locator('.politics-grade-submit').click()
        page.wait_for_timeout(200)
        grade1 = page.locator('.politics-grade-result').text_content()
        assert '✅ 回答正确' in grade1, f'Unexpected Q1 grade: {grade1}'

        page.click('#btnToggle')
        page.wait_for_timeout(300)
        sol1 = page.locator('#solutionTextCard').text_content()
        assert '【参考答案】A' in sol1 and '【简析】' in sol1

        # Verify option notes (+ 添加标注), save a note on option A
        add_btns = page.locator('#questionTextCard .politics-choice-note-add')
        assert add_btns.count() == 4, f'Expected 4 option note buttons, got {add_btns.count()}'
        note_zone_a = page.locator('#questionTextCard .q-choice-item[data-choice="A"] .politics-choice-note-zone')
        note_zone_a.locator('.politics-choice-note-add').click()
        note_zone_a.locator('.politics-choice-note-input').fill('时政重点：建党105周年')
        note_zone_a.locator('.politics-choice-note-save').click()
        page.wait_for_timeout(150)
        assert '时政重点：建党105周年' in note_zone_a.locator('.politics-choice-note-text').text_content()

        # Verify text highlighter API initialized + CSS.highlights available
        hl_ok = page.evaluate("""() => {
            return Boolean(window.CSS && window.CSS.highlights && window.PoliticsTextHighlighter);
        }""")
        assert hl_ok, 'PoliticsTextHighlighter or CSS.highlights missing'

        shot_single = os.path.join(ARTIFACT_DIR, 'politics_shizheng190_single_live.png')
        page.screenshot(path=shot_single, full_page=False)

        # Verify 5-level mastery status button (#btnProficient) marks Q1 and auto-advances to Q2
        page.click('#btnProficient')
        page.wait_for_timeout(200)
        q1_nav_cls = nav_btns.nth(0).get_attribute('class') or ''
        assert 'proficient' in q1_nav_cls, f'Expected proficient class on Q1 nav btn, got: {q1_nav_cls}'

        # Spot-check Single Q7 & Q8
        nav_btns.nth(6).click()
        page.wait_for_timeout(200)
        assert '滹沱河' in page.locator('#questionTextCard .q-stem').text_content()

        nav_btns.nth(7).click()
        page.wait_for_timeout(200)
        assert '马克思主义执政党' in page.locator('#questionTextCard .q-stem').text_content()

        # 3. Chapter 2: 多选题（第1-50题）
        page.click('#trigChapter')
        page.wait_for_timeout(200)
        page.locator('#panelChapter .title-option', has_text='多选题（第1-50题）').click()
        page.wait_for_timeout(450)
        assert nav_btns.count() == 50
        assert nav_btns.nth(0).text_content().strip() == '多1'
        assert nav_btns.nth(49).text_content().strip() == '多50'
        assert '满分 100分' in mock_panel.text_content()

        assert '庆祝中国共产党' in page.locator('#questionTextCard .q-stem').text_content()
        nav_btns.nth(15).click()  # Multi Q16
        page.wait_for_timeout(200)
        opt_16a = page.locator('#questionTextCard .q-choice-item[data-choice="A"] .choice-text').text_content()
        assert '是在深刻总结一百多年来我们党加强自身建设丰富经验的基础上形成' in opt_16a

        # 4. Chapter 3: 多选题（第51-100题）
        page.click('#trigChapter')
        page.wait_for_timeout(200)
        page.locator('#panelChapter .title-option', has_text='多选题（第51-100题）').click()
        page.wait_for_timeout(450)
        assert nav_btns.count() == 50
        assert nav_btns.nth(0).text_content().strip() == '多51'
        assert nav_btns.nth(49).text_content().strip() == '多100'

        # 5. Chapter 4: 多选题（第101-147题）
        page.click('#trigChapter')
        page.wait_for_timeout(200)
        page.locator('#panelChapter .title-option', has_text='多选题（第101-147题）').click()
        page.wait_for_timeout(450)
        assert nav_btns.count() == 47
        assert nav_btns.nth(0).text_content().strip() == '多101'
        assert nav_btns.nth(46).text_content().strip() == '多147'
        assert '满分 94分' in mock_panel.text_content()

        # Q147 (last question, 0-indexed 46)
        nav_btns.nth(46).click()
        page.wait_for_timeout(250)
        assert page.locator('#questionTextCard .q-type-badge').text_content().strip() == '多选题'
        for ch_key in ('A', 'B', 'C'):
            page.locator(f'#questionTextCard .q-choice-item[data-choice="{ch_key}"]').click()
        page.locator('.politics-grade-submit').click()
        page.wait_for_timeout(200)
        assert '✅ 回答正确' in page.locator('.politics-grade-result').text_content()

        page.click('#btnToggle')
        page.wait_for_timeout(250)
        sol147 = page.locator('#solutionTextCard').text_content()
        assert '全球治理倡议' in sol147

        shot_multi = os.path.join(ARTIFACT_DIR, 'politics_shizheng190_multi_live.png')
        page.screenshot(path=shot_multi, full_page=False)

        # 6. Homepage index.html check
        index_url = f"file:///{BASE_DIR.replace(os.sep, '/')}/index.html"
        page.goto(index_url, wait_until='networkidle')
        page.wait_for_timeout(500)

        real_console_errs = [e for e in console_errors if not any(x in e for x in ('favicon', 'ERR_FILE_NOT_FOUND'))]
        assert not real_console_errs, f'Console errors: {real_console_errs}'
        assert not page_errors, f'Page errors: {page_errors}'

        browser.close()

    print('✅ 肖秀荣时政190题 E2E 浏览器全链路验证全部通过 (0 errors)！')


if __name__ == '__main__':
    test_politics_shizheng190_e2e()
