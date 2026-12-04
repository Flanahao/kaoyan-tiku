import json
import os
import sys
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = r'D:\考研题库网站'
ARTIFACT_DIR = r'C:\Users\Flanagan\.gemini\antigravity\brain\6c02d654-563e-4c6e-8a54-ccd10acb55ec'


def verify_daya_dataset():
    json_path = os.path.join(BASE_DIR, 'data', 'politics', 'xiao8_daya_notes.json')
    js_path = os.path.join(BASE_DIR, 'js', 'politics-xiao8-daya-notes.js')
    assert os.path.exists(json_path), f'Missing {json_path}'
    assert os.path.exists(js_path), f'Missing {js_path}'

    data = json.load(open(json_path, 'r', encoding='utf-8'))
    assert len(data) == 8, f'Expected 8 sets, got {len(data)}'

    total_q = 0
    total_img = 0
    for s in range(1, 9):
        ch_id = f'pol_mock_mock27_xxr_{s}'
        assert ch_id in data, f'Missing chapter {ch_id}'
        ch_map = data[ch_id]
        assert len(ch_map) == 33, f'{ch_id} expected 33 questions, got {len(ch_map)}'
        for q_no in range(1, 34):
            label = f'单{q_no}' if q_no <= 16 else f'多{q_no}'
            imgs = ch_map.get(label, [])
            assert imgs, f'Missing slides for {ch_id} {label}'
            for rel in imgs:
                abs_p = os.path.join(BASE_DIR, rel.replace('/', os.sep))
                assert os.path.exists(abs_p), f'Missing slide image: {abs_p}'
                assert os.path.getsize(abs_p) > 2048, f'Suspicious tiny image: {abs_p}'
                total_img += 1
            total_q += 1

    print(f'✅ 大牙肖八数据集校验通过：8 套共 {total_q} 题，{total_img} 张 WebP 课件全部存在且非空')


def test_xiao8_daya_notes_e2e():
    verify_daya_dataset()
    os.makedirs(ARTIFACT_DIR, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width': 1440, 'height': 920})
        console_errors = []
        page_errors = []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda err: page_errors.append(str(err)))

        url = f"file:///{BASE_DIR.replace(os.sep, '/')}/study.html?subject=politics"
        page.goto(url, wait_until='networkidle')
        page.wait_for_timeout(600)
        page.evaluate('() => localStorage.clear()')
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(600)

        # Default workbook (27肖1000): preset DaYa panel must be hidden
        assert not page.locator('#notesPresetDaya').is_visible(), '#notesPresetDaya should be hidden outside 肖秀荣八套卷'

        # Switch to 27模拟卷 -> 肖秀荣八套卷 第1套
        page.click('#trigWb')
        page.wait_for_timeout(150)
        page.locator('#panelWb .title-option', has_text='27模拟卷').click()
        page.wait_for_timeout(450)
        assert page.locator('#txtSubj').text_content().strip() == '肖秀荣八套卷'

        # Verify Set 1 Q1 (单1) renders DaYa slide image cleanly
        preset = page.locator('#notesPresetDaya')
        assert preset.is_visible(), '#notesPresetDaya should be visible on 肖秀荣八套卷 第1套 单1'
        img1 = preset.locator('.notes-preset-daya-img').first
        assert img1.evaluate('el => el.complete && el.naturalWidth > 200'), 'Set 1 Q1 DaYa slide failed to load'

        # Click image to open zoom lightbox and close with Escape
        img1.click()
        page.wait_for_timeout(200)
        assert page.locator('#noteImgZoomModal.show').count() == 1, 'Zoom lightbox did not open'
        page.keyboard.press('Escape')
        page.wait_for_timeout(150)
        assert page.locator('#noteImgZoomModal.show').count() == 0, 'Zoom lightbox did not close on Escape'

        # Verify collapse/expand toggle works
        preset.locator('.notes-preset-daya-btn', has_text='收起课件').click()
        assert preset.evaluate('el => el.classList.contains("is-collapsed")')
        preset.locator('.notes-preset-daya-btn', has_text='展开课件').click()
        assert not preset.evaluate('el => el.classList.contains("is-collapsed")')

        # Test old manual noteimg:// cleanup preserves text notes
        page.click('#btnNoteEdit')
        page.locator('#notesTextarea').fill('个人补充口诀\n![旧手截](noteimg://nimg_legacy_123)')
        page.click('#btnNoteSave')
        page.wait_for_timeout(200)
        assert '个人补充口诀' in page.locator('#notesRender').text_content()
        clean_btn = preset.locator('.notes-preset-daya-btn.is-clean')
        assert clean_btn.is_visible(), 'Cleanup button should appear when old noteimg:// exists'
        clean_btn.click()
        page.wait_for_timeout(200)
        assert '个人补充口诀' in page.locator('#notesRender').text_content()
        assert preset.locator('.notes-preset-daya-btn.is-clean').count() == 0

        # Spot-check Set 1 Q17 (多17) & capture live screenshot
        page.locator('#qnav button').nth(16).click()
        page.wait_for_timeout(350)
        assert preset.is_visible()
        assert preset.locator('.notes-preset-daya-img').first.evaluate('el => el.complete && el.naturalWidth > 200')
        page.locator('#notesPresetDaya').scroll_into_view_if_needed()
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'xiao8_daya_notes_live.png'), full_page=False)

        # Spot-check Set 4 Q10 & Set 8 Q33
        page.click('#trigChapter')
        page.wait_for_timeout(150)
        page.locator('#panelChapter .title-option', has_text='第4套').first.click()
        page.wait_for_timeout(350)
        page.locator('#qnav button').nth(9).click()
        page.wait_for_timeout(300)
        assert preset.is_visible() and preset.locator('.notes-preset-daya-img').first.evaluate('el => el.complete && el.naturalWidth > 200')

        page.click('#trigChapter')
        page.wait_for_timeout(150)
        page.locator('#panelChapter .title-option', has_text='第8套').first.click()
        page.wait_for_timeout(350)
        page.locator('#qnav button').nth(32).click()
        page.wait_for_timeout(300)
        assert preset.is_visible() and preset.locator('.notes-preset-daya-img').first.evaluate('el => el.complete && el.naturalWidth > 200')

        real_console_errs = [e for e in console_errors if not any(x in e for x in ('favicon', 'ERR_FILE_NOT_FOUND'))]
        assert not real_console_errs, f'Console errors: {real_console_errs}'
        assert not page_errors, f'Page errors: {page_errors}'
        browser.close()

    print('✅ 大牙肖八课件笔记 E2E 全链路验证通过 (0 errors)！')


if __name__ == '__main__':
    test_xiao8_daya_notes_e2e()
