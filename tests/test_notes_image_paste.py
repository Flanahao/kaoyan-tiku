import os
import sys
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = r'D:\考研题库网站'
ARTIFACT_DIR = r'C:\Users\Flanagan\.gemini\antigravity\brain\6c02d654-563e-4c6e-8a54-ccd10acb55ec'

# 160x80 crisp PNG test helper inside browser via canvas
DISPATCH_PASTE_IMAGE_JS = """async ({ targetSelector, color, label }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 80;
    const c = canvas.getContext('2d');
    c.fillStyle = color || '#eef2ff';
    c.fillRect(0, 0, 160, 80);
    c.fillStyle = '#1e3a8a';
    c.font = 'bold 15px sans-serif';
    c.fillText(label || 'Note Img Test', 18, 46);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    const file = new File([blob], 'screenshot.png', { type: 'image/png' });
    const dt = new DataTransfer();
    dt.items.add(file);
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    const el = targetSelector ? document.querySelector(targetSelector) : document;
    el.dispatchEvent(ev);
}"""


def test_notes_image_paste():
    os.makedirs(ARTIFACT_DIR, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width': 1366, 'height': 840})
        console_errors = []
        page_errors = []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda err: page_errors.append(str(err)))

        url = f"file:///{BASE_DIR.replace(os.sep, '/')}/study.html?subject=shu1"
        page.goto(url, wait_until='networkidle')
        page.wait_for_timeout(700)
        page.evaluate('() => localStorage.clear()')
        page.goto(url, wait_until='networkidle')
        page.wait_for_timeout(700)

        # 1. Enter Edit mode on Q1, type Markdown + bare LaTeX + $...$ LaTeX, then Ctrl+V paste an image!
        page.click('#btnNoteEdit')
        page.wait_for_timeout(200)
        assert page.locator('#btnNoteImg').is_visible(), 'Insert image button must be visible in edit mode'

        ta = page.locator('#notesTextarea')
        ta.fill('**关键推导**：\n\\int_0^1 x^2 dx = \\frac{1}{3}\n内联公式 $e^{i\\pi}+1=0$ 示意图：')
        ta.dispatch_event('input')
        page.wait_for_timeout(250)

        # Paste screenshot image on textarea
        page.evaluate(DISPATCH_PASTE_IMAGE_JS, {'targetSelector': '#notesTextarea', 'color': '#dbeafe', 'label': 'Math Graph'})
        page.wait_for_timeout(500)

        ta_val = ta.input_value()
        print('   编辑框粘贴后文本:', repr(ta_val))
        assert '![笔记图片](noteimg://' in ta_val, f'Missing noteimg token in textarea: {ta_val}'
        assert len(ta_val) < 300, 'Textarea must store clean reference, not raw huge base64'

        # Verify preview renders BOTH KaTeX (bare + inline) and the pasted image
        assert page.locator('#notesPreview .katex').count() >= 2, 'LaTeX formulas must render in preview'
        preview_img = page.locator('#notesPreview img.note-pasted-img')
        assert preview_img.count() == 1, 'Pasted image must render in #notesPreview'
        preview_ok = preview_img.evaluate('(img) => img.complete && img.naturalWidth === 160 && img.src.startsWith("data:image/")')
        assert preview_ok, 'Preview image did not load cleanly'

        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'notes_image_paste_editing.png'))

        # 2. Save note and verify view mode + persistence across page reload (IndexedDB)
        page.click('#btnNoteSave')
        page.wait_for_timeout(300)
        render_img = page.locator('#notesRender img.note-pasted-img')
        assert render_img.count() == 1
        assert page.locator('#notesRender .katex').count() >= 2
        render_ok = render_img.evaluate('(img) => img.complete && img.naturalWidth === 160')
        assert render_ok

        # Reload page & verify IndexedDB hydration restores pasted image seamlessly!
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(800)
        hydrated = page.locator('#notesRender img.note-pasted-img')
        assert hydrated.count() == 1, 'Note image missing after reload'
        hydrated_ok = hydrated.evaluate('(img) => img.complete && img.naturalWidth === 160 && img.src.startsWith("data:image/")')
        assert hydrated_ok, 'IndexedDB hydration failed after page reload'
        page.screenshot(path=os.path.join(ARTIFACT_DIR, 'notes_image_paste_saved.png'))

        # 3. Click image in view mode -> zoom lightbox opens, Esc closes
        hydrated.first.click()
        page.wait_for_timeout(200)
        zoom = page.locator('#noteImgZoomModal.show')
        assert zoom.count() == 1, 'Zoom lightbox modal did not open on image click'
        page.keyboard.press('Escape')
        page.wait_for_timeout(200)
        assert page.locator('#noteImgZoomModal.show').count() == 0, 'Esc did not close zoom modal'

        # 4. Test direct Ctrl+V paste on Q2 WITHOUT clicking 编辑 first!
        page.locator('#qnav button').nth(1).click()
        page.wait_for_timeout(300)
        assert page.locator('#notesDuo').is_hidden()
        page.evaluate(DISPATCH_PASTE_IMAGE_JS, {'targetSelector': None, 'color': '#dcfce7', 'label': 'Quick Paste'})
        page.wait_for_timeout(500)
        assert page.locator('#notesDuo').is_visible(), 'Direct paste should auto-enter note edit mode'
        assert page.locator('#notesPreview img.note-pasted-img').count() == 1

        # Press Enter saves note cleanly!
        page.locator('#notesTextarea').press('Enter')
        page.wait_for_timeout(300)
        assert page.locator('#notesDuo').is_hidden()
        assert page.locator('#notesRender img.note-pasted-img').count() == 1

        # 5. Test XSS sanitization + image paste + backup export includes noteImages
        page.click('#btnNoteEdit')
        page.wait_for_timeout(200)
        page.locator('#notesTextarea').fill('<img src=x onerror=alert(1)> 安全测试')
        page.evaluate(DISPATCH_PASTE_IMAGE_JS, {'targetSelector': '#notesTextarea', 'color': '#fef3c7', 'label': 'Safe Img'})
        page.wait_for_timeout(400)
        preview_html = page.locator('#notesPreview').inner_html()
        assert 'onerror' not in preview_html, 'XSS attribute must remain stripped by DOMPurify'
        assert page.locator('#notesPreview img.note-pasted-img').count() == 1

        exported_imgs = page.evaluate('() => window.NotesImageStore.exportAllImages()')
        print('   IndexedDB 导出图片数:', len(exported_imgs))
        assert len(exported_imgs) >= 3

        # Clean up test notes in localStorage & IndexedDB before finishing
        page.evaluate('() => { localStorage.clear(); try { indexedDB.deleteDatabase("kaoyan_tiku_notes_media_v1"); } catch (e) {} }')

        real_errs = [e for e in console_errors if not any(x in e for x in ('favicon', 'ERR_FILE_NOT_FOUND'))]
        assert not real_errs, f'Console errors: {real_errs}'
        assert not page_errors, f'Page errors: {page_errors}'

        browser.close()

    print('✅ 笔记直接粘贴图片（混合裸/内联 LaTeX、IndexedDB 刷新持久化、点击放大预览、免点编辑粘贴、XSS 过滤）全部通过！')


if __name__ == '__main__':
    test_notes_image_paste()
