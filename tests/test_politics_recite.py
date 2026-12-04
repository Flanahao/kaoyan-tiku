import json
import os
import sys
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = r'D:\考研题库网站'
ARTIFACT_DIR = r'C:\Users\Flanagan\.gemini\antigravity\brain\6c02d654-563e-4c6e-8a54-ccd10acb55ec'


def verify_onepage_dataset():
    json_path = os.path.join(BASE_DIR, 'data', 'politics', 'onepage_recite.json')
    js_path = os.path.join(BASE_DIR, 'js', 'politics-onepage-data.js')
    img_path = os.path.join(BASE_DIR, 'assets', 'politics', 'onepage', 'shi-gang-overview.png')
    for p in (json_path, js_path, img_path):
        assert os.path.exists(p), f'Missing {p}'

    data = json.load(open(json_path, 'r', encoding='utf-8'))
    assert data['total_points'] == 100
    assert data['total_questions'] == 729

    pts = data['points']
    qs = data['questions']
    assert len(pts) == 100
    assert [p['sourceIndex'] for p in pts] == list(range(1, 101))

    part_counts = {}
    for pt in pts:
        part = pt['part']
        part_counts[part] = part_counts.get(part, 0) + 1
        if pt['id'] != 'MN037':
            assert 'rc-cloze' in pt['clozeHtml'], f"Missing rc-cloze in {pt['id']}"
        for qid in pt.get('questionIds', []):
            assert qid in qs, f'Unresolved qid {qid} in {pt["id"]}'
            q = qs[qid]
            assert q['stem'] and len(q['choices']) >= 2 and q['answer']

    assert part_counts == {'马原': 36, '史纲': 58, '其他': 6}, f'Unexpected part counts: {part_counts}'
    print('✅ 一页纸背诵数据集校验通过：100 考点（马原36/史纲58/其他6）+ 729 道关联真题模拟题')


def test_politics_recite_e2e():
    verify_onepage_dataset()
    os.makedirs(ARTIFACT_DIR, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width': 1440, 'height': 920})
        console_errors = []
        page_errors = []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda err: page_errors.append(str(err)))

        # 1. Verify entry links exist in study.html?subject=politics and politics.html
        study_url = f"file:///{BASE_DIR.replace(os.sep, '/')}/study.html?subject=politics"
        page.goto(study_url, wait_until='networkidle')
        page.wait_for_timeout(500)
        assert page.locator('#btnNavPoliticsRecite').count() == 1
        assert page.locator('#btnPoliticsReciteQuick').is_visible(), '#btnPoliticsReciteQuick should be visible on politics workbench'

        pol_url = f"file:///{BASE_DIR.replace(os.sep, '/')}/politics.html"
        page.goto(pol_url, wait_until='networkidle')
        page.wait_for_timeout(400)
        assert page.locator('a[href="politics-recite.html"]').count() >= 1

        # 2. Load politics-recite.html cleanly
        recite_url = f"file:///{BASE_DIR.replace(os.sep, '/')}/politics-recite.html"
        page.goto(recite_url, wait_until='networkidle')
        page.wait_for_timeout(400)
        page.evaluate('() => localStorage.clear()')
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(500)

        # Jump to 知识点 002 (马克思主义)
        page.fill('#rcJumpInput', '2')
        page.click('#btnRcJump')
        page.wait_for_timeout(250)
        assert page.locator('#rcKpNo').text_content().strip() == '知识点 002'
        assert page.locator('#rcKpTitle').text_content().strip() == '马克思主义'

        # Verify Cloze masks start hidden, click reveals & toggles back cleanly
        clozes = page.locator('#rcKpBody .rc-cloze')
        assert clozes.count() >= 5
        first_cloze = clozes.first
        assert first_cloze.get_attribute('aria-expanded') == 'false'
        assert not first_cloze.evaluate('el => el.classList.contains("is-revealed")')

        first_cloze.click()
        page.wait_for_timeout(120)
        assert first_cloze.get_attribute('aria-expanded') == 'true'
        assert first_cloze.evaluate('el => el.classList.contains("is-revealed")')
        assert '人民性' in first_cloze.text_content()

        first_cloze.click()
        assert first_cloze.get_attribute('aria-expanded') == 'false'

        # Reveal first two blanks for clear screenshot after checking toggle
        first_cloze.click()
        clozes.nth(1).click()

        # Verify 全部显示 / 全部遮挡 button
        page.click('#btnRcRevealAll')
        assert clozes.last.evaluate('el => el.classList.contains("is-revealed")')
        page.click('#btnRcRevealAll')
        assert not clozes.last.evaluate('el => el.classList.contains("is-revealed")')
        first_cloze.click()  # keep one revealed for screenshot

        # Verify 5-level mastery persistence across reload
        prof_btn = page.locator('#rcMasteryBtns [data-rc-status="proficient"]')
        prof_btn.click()
        page.wait_for_timeout(150)
        assert 'active' in (prof_btn.get_attribute('class') or '')
        assert page.locator('[data-mf="proficient"]').text_content().strip() == '1'

        # Verify Right Pane: 9 linked questions, mastery bar, grading, option notes, solution
        assert '共 9 题' in page.locator('#rcQuizSummary').text_content()
        q_card = page.locator('#questionTextCard')
        qm_bar = page.locator('#rcQMasteryBar')
        assert q_card.is_visible() and qm_bar.is_visible(), 'Right-pane question & mastery bar must be visible'
        fam_q_btn = qm_bar.locator('[data-rc-qstatus="familiar"]')
        fam_q_btn.click()
        page.wait_for_timeout(150)
        assert 'active' in (fam_q_btn.get_attribute('class') or '')
        first_pill_label = page.locator('#rcQNavPills .rc-qpill').first.locator('span').nth(1).text_content().strip()
        assert page.locator('#rcQNavPills .rc-qpill').first.locator('.rc-dot.is-familiar').count() == 1

        page.locator('#questionTextCard .q-choice-item').first.click()
        page.locator('.politics-grade-submit').click()
        page.wait_for_timeout(150)
        grade_status = page.locator('.politics-grade-result').get_attribute('data-status')
        assert grade_status in ('correct', 'incorrect')

        # Add an option note
        zone_a = page.locator('#questionTextCard .q-choice-item[data-choice="A"] .politics-choice-note-zone')
        zone_a.locator('.politics-choice-note-add').click()
        zone_a.locator('.politics-choice-note-input').fill('对应一页纸：本质属性-人民性')
        zone_a.locator('.politics-choice-note-save').click()
        page.wait_for_timeout(150)
        assert '本质属性-人民性' in zone_a.locator('.politics-choice-note-text').text_content()

        # Open solution
        page.click('#btnRcToggleSol')
        page.wait_for_timeout(200)
        assert page.locator('#solutionTextCard').is_visible()
        assert '正确答案' in page.locator('#solutionTextCard').text_content()

        # Capture light mode screenshot
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'politics_recite_light_live.png'), full_page=False)

        # Reload and confirm BOTH left-pane and right-pane mastery persisted
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(400)
        assert page.locator('#rcKpNo').text_content().strip() == '知识点 002'
        assert 'active' in (page.locator('#rcMasteryBtns [data-rc-status="proficient"]').get_attribute('class') or '')
        assert 'active' in (page.locator('#rcQMasteryBar [data-rc-qstatus="familiar"]').get_attribute('class') or '')

        # Check KP 037 (MN037 史纲整体脉络) image renders
        page.fill('#rcJumpInput', '37')
        page.click('#btnRcJump')
        page.wait_for_timeout(300)
        assert page.locator('#rcKpBody .rc-overview-img').evaluate('el => el.complete && el.naturalWidth > 200')

        # Switch back to KP 002, enable dark mode, reveal a blank + open solution, screenshot
        page.fill('#rcJumpInput', '2')
        page.click('#btnRcJump')
        page.wait_for_timeout(250)
        page.click('#btnRcDark')
        page.wait_for_timeout(150)
        assert page.evaluate('() => document.body.classList.contains("dark-mode")')
        page.locator('#rcKpBody .rc-cloze').first.click()
        page.click('#btnRcToggleSol')
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'politics_recite_dark_live.png'), full_page=False)

        # 3. Verify study.html?subject=politics unified chapters, sync, mock exam gating & Maozhongte nav fix
        page.goto(study_url, wait_until='networkidle')
        page.wait_for_timeout(600)

        # 3a. 27肖1000 must NOT show #politicsMockExamPanel
        assert not page.locator('#politicsMockExamPanel').is_visible(), 'Mock exam must be hidden on 27肖1000'

        # 3b. Fix verification: 毛中特 第四章 & 导论, 新思想 第十三章 must each have ONLY ONE 单选题 & ONE 多选题 header
        page.click('#trigSubj')
        page.wait_for_timeout(150)
        page.locator('#panelSubj .title-option', has_text='毛中特').click()
        page.wait_for_timeout(350)
        headers_intro = page.locator('#qnav .section-header').all_text_contents()
        assert headers_intro == ['单选题', '多选题'], f'Unexpected headers in 毛中特 导论: {headers_intro}'

        page.click('#trigChapter')
        page.wait_for_timeout(150)
        page.locator('#panelChapter .title-option', has_text='第四章').click()
        page.wait_for_timeout(350)
        headers_ch4 = page.locator('#qnav .section-header').all_text_contents()
        assert headers_ch4 == ['单选题', '多选题'], f'Unexpected headers in 毛中特 第四章: {headers_ch4}'
        assert page.locator('#qnav button').count() == 17
        assert not page.locator('#politicsMockExamPanel').is_visible()
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'xiao1000_maozhongte_fixed_live.png'), full_page=False)

        page.click('#trigSubj')
        page.wait_for_timeout(150)
        page.locator('#panelSubj .title-option', has_text='新思想').click()
        page.wait_for_timeout(250)
        page.click('#trigChapter')
        page.wait_for_timeout(150)
        page.locator('#panelChapter .title-option', has_text='第十三章').click()
        page.wait_for_timeout(350)
        headers_x13 = page.locator('#qnav .section-header').all_text_contents()
        assert headers_x13 == ['单选题', '多选题'], f'Unexpected headers in 新思想 第十三章: {headers_x13}'

        # 3c. 一页纸背诵 inside study.html (#panelWb -> 知识点 & 关联题目)
        page.click('#trigWb')
        page.wait_for_timeout(150)
        assert page.locator('#panelWb .title-option', has_text='一页纸背诵').count() == 1
        page.locator('#panelWb .title-option', has_text='一页纸背诵').click()
        page.wait_for_timeout(400)

        page.click('#trigSubj')
        page.wait_for_timeout(150)
        op_subjs = [t.strip() for t in page.locator('#panelSubj .title-option').all_text_contents()]
        assert '知识点' in op_subjs and '关联题目' in op_subjs, f'Unexpected 一页纸背诵 subjs: {op_subjs}'
        page.locator('#panelSubj .title-option', has_text='知识点').click()
        page.wait_for_timeout(350)

        assert not page.locator('#politicsMockExamPanel').is_visible(), 'Mock exam must be hidden on 一页纸背诵 知识点'
        assert page.locator('#qnav .section-header').all_text_contents() == ['知识点']
        assert page.locator('#qnav button').count() == 36
        # KP002 (idx=1, label 知2) must already be marked proficient from politics-recite.html!
        assert 'proficient' in (page.locator('#qnav button').nth(1).get_attribute('class') or ''), 'KP002 mastery did not sync to study.html'

        page.locator('#qnav button').nth(1).click()
        page.wait_for_timeout(250)
        study_cloze = page.locator('#questionTextCard .rc-cloze').first
        assert study_cloze.get_attribute('aria-expanded') == 'false'
        study_cloze.click()
        assert study_cloze.get_attribute('aria-expanded') == 'true' and '人民性' in study_cloze.text_content()
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'study_onepage_kp_live.png'), full_page=False)

        # Switch to 关联题目 inside study.html & confirm right-pane question mastery synced
        page.click('#trigSubj')
        page.wait_for_timeout(150)
        page.locator('#panelSubj .title-option', has_text='关联题目').click()
        page.wait_for_timeout(400)
        assert not page.locator('#politicsMockExamPanel').is_visible(), 'Mock exam must be hidden on 一页纸背诵 关联题目'
        assert page.locator('#qnav .section-header').all_text_contents() == ['单选题', '多选题']
        fam_cnt = page.evaluate("""() => {
            return document.querySelectorAll('#qnav button.familiar').length;
        }""")
        assert fam_cnt >= 1, f'Expected synced familiar question in 关联题目 ({first_pill_label}), found {fam_cnt}'

        # 3d. Confirm 27模拟卷 STILL shows #politicsMockExamPanel!
        page.click('#trigWb')
        page.wait_for_timeout(150)
        page.locator('#panelWb .title-option', has_text='27模拟卷').click()
        page.wait_for_timeout(400)
        assert page.locator('#politicsMockExamPanel').is_visible(), 'Mock exam MUST remain visible on 27模拟卷'
        assert '满分 50分' in page.locator('#politicsMockExamPanel').text_content()

        real_console_errs = [e for e in console_errors if not any(x in e for x in ('favicon', 'ERR_FILE_NOT_FOUND'))]
        assert not real_console_errs, f'Console errors: {real_console_errs}'
        assert not page_errors, f'Page errors: {page_errors}'
        browser.close()

    print('✅ 考研政治一页纸背诵工作台 E2E 全链路验证通过 (0 errors)！')


if __name__ == '__main__':
    test_politics_recite_e2e()
