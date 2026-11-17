"""Extract 27 Xiao Xiurong 8 Mock Sets (PDF) into standard Politics JSON/JS question bank files."""

import json
import os
import re
import sys

import fitz

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = r'D:\考研题库网站'
DEFAULT_PDF_PATH = r'D:\QQdownload\【题目+解析】27肖秀荣八套卷.pdf'

CIRCLED_MAP = {
    '1': '①', '2': '②', '3': '③', '4': '④',
    '5': '⑤', '6': '⑥', '7': '⑦', '8': '⑧', '9': '⑨',
}

CN_NUM_MAP = {
    '一': 1, '二': 2, '三': 3, '四': 4,
    '五': 5, '六': 6, '七': 7, '八': 8,
}

# Normalize Mathematical Italic Unicode symbols (U+1D434..U+1D467) & known PDF glyph typos
CHAR_NORMALIZE_MAP = {
    **{chr(0x1D434 + i): chr(ord('A') + i) for i in range(26)},
    **{chr(0x1D44E + i): chr(ord('a') + i) for i in range(26)},
    'ℎ': 'h',
    '′': "'",
    '\u037e': '；',  # Greek question mark used as semicolon
    '\u039b': 'A',   # Greek Lambda OCR artifact for option letter A
    '⋯': '…',
}

# Known source-PDF typos / OCR artifacts confirmed against visual rendering
EXACT_TEXT_FIXES = (
    ('决定)的说明》', '决定〉的说明》'),
    ('(两个一百年’', '‘两个一百年’'),
    ('‘适乎世界之潮流，合乎人群之需要”', '‘适乎世界之潮流，合乎人群之需要’”'),
    ('‘适乎世界之潮流，合乎人群之需要，', '‘适乎世界之潮流，合乎人群之需要’，'),
    ('(中共中央国务院关于发展新质生产力的意见》', '《中共中央国务院关于发展新质生产力的意见》'),
    ('(美丽中国建设“十五五”规划》', '《美丽中国建设“十五五”规划》'),
    ('不摘双重标准', '不搞双重标准'),
)

SECTION_HEADER_RE = re.compile(r'^[一二]、(?:单|多)项选择题：第\s*\d+~\d+\s*小题')
SECTION_CONT_RE = re.compile(
    r'^(?:一个选项是最符合题目要求的。|中，至少有两个选项是符合题目要求的|'
    r'有两个选项是符合题目要求的。多选、少选或错选均不得分。)'
)
SET_HEADING_RE = re.compile(r'^27\s*肖八第([一二三四五六七八])套$')
Q_START_RE = re.compile(r'^(\d{1,2})\.\s+(.*)$')
ANS_HEADER_RE = re.compile(r'^答案与解析：\s*【答案】\s*([A-D]+)\s*(.*)$')


def normalize_chars(text):
    """Normalize mathematical glyphs, circled-digit leftovers, and null-byte glyph errors."""
    res = ''.join(CHAR_NORMALIZE_MAP.get(ch, ch) for ch in text)
    res = res.replace('奕\x00', '奕䜣')
    res = res.replace('\x00析', '简析')
    return res.replace('\x00', '')


def apply_exact_fixes(text):
    """Apply verified corrections for source PDF typographical/OCR errors."""
    for old, new in EXACT_TEXT_FIXES:
        text = text.replace(old, new)
    return text


def is_circle_drawing(rect):
    """Return True if drawing rect matches a LaTeX \\textcircled enclosing ring."""
    w, h = rect.width, rect.height
    return 9 <= w <= 18 and 9 <= h <= 18 and abs(w - h) < 2


def is_fraction_bar(rect):
    """Return True if drawing rect matches a horizontal inline fraction bar."""
    return 3 <= rect.width <= 25 and rect.height < 1.5 and 45 < rect.y0 < 790


def extract_page_lines(page, page_num):
    """Extract visually ordered lines, mapping vector circles to ①-⑨ and fraction bars to a/b."""
    circles = []
    frac_bars = []
    for d in page.get_drawings():
        r = d['rect']
        if is_circle_drawing(r):
            circles.append(r)
        elif is_fraction_bar(r):
            frac_bars.append(r)

    raw_spans = []
    for block in page.get_text('dict')['blocks']:
        if 'lines' not in block:
            continue
        for line in block['lines']:
            for span in line['spans']:
                txt = span['text']
                if not txt:
                    continue
                bbox = fitz.Rect(span['bbox'])
                font = span['font']
                size = span['size']

                # Strip running header, footer, and mid-page watermarks
                if bbox.y1 < 45 or bbox.y0 > 790:
                    continue
                if '公众号' in txt and ('风中羽' in txt or size < 8):
                    continue
                if font == 'FandolHei-Regular' and size < 8 and '小易' in txt:
                    continue

                txt = normalize_chars(txt)
                cx = (bbox.x0 + bbox.x1) / 2
                cy = (bbox.y0 + bbox.y1) / 2
                for cr in circles:
                    if cr.x0 - 2 <= cx <= cr.x1 + 2 and cr.y0 - 2 <= cy <= cr.y1 + 2:
                        stripped = txt.strip()
                        if stripped in CIRCLED_MAP:
                            txt = CIRCLED_MAP[stripped]
                        break

                raw_spans.append({
                    'text': txt,
                    'x0': bbox.x0,
                    'x1': bbox.x1,
                    'y0': bbox.y0,
                    'y1': bbox.y1,
                    'yc': cy,
                    'font': font,
                    'used': False,
                })

    # Reconstruct LaTeX stacked fractions (e.g. m/v) into inline spans
    merged_fracs = []
    for bar in frac_bars:
        nums, dens = [], []
        for sp in raw_spans:
            if sp['used'] or not sp['text'].strip():
                continue
            if sp['x1'] < bar.x0 - 3 or sp['x0'] > bar.x1 + 3:
                continue
            if bar.y0 - 16 <= sp['y0'] and sp['y1'] <= bar.y0 + 3:
                nums.append(sp)
            elif bar.y0 - 3 <= sp['y0'] and sp['y1'] <= bar.y0 + 18:
                dens.append(sp)
        if nums and dens:
            nums.sort(key=lambda s: s['x0'])
            dens.sort(key=lambda s: s['x0'])
            num_txt = ''.join(s['text'].strip() for s in nums)
            den_txt = ''.join(s['text'].strip() for s in dens)
            for s in nums + dens:
                s['used'] = True
            merged_fracs.append({
                'text': f'{num_txt}/{den_txt}',
                'x0': bar.x0,
                'x1': bar.x1,
                'y0': bar.y0 - 6.0,
                'y1': bar.y0 + 6.0,
                'yc': bar.y0,
                'font': 'MergedFrac',
                'used': False,
            })

    spans = [sp for sp in raw_spans if not sp['used']] + merged_fracs
    spans.sort(key=lambda s: (s['yc'], s['x0']))

    visual_lines = []
    for sp in spans:
        if not visual_lines or abs(sp['yc'] - visual_lines[-1]['yc_anchor']) > 5.5:
            visual_lines.append({'yc_anchor': sp['yc'], 'spans': [sp]})
        else:
            visual_lines[-1]['spans'].append(sp)

    out_lines = []
    for ln in visual_lines:
        ln['spans'].sort(key=lambda s: s['x0'])
        parts = []
        prev_x1 = None
        for s in ln['spans']:
            t = s['text']
            if prev_x1 is not None and (s['x0'] - prev_x1) > 18:
                parts.append('    ' + t)
            else:
                parts.append(t)
            prev_x1 = s['x1']
        line_str = ''.join(parts).strip()
        if not line_str or line_str == '公众号：风中羽小易':
            continue
        is_bold = any('Bold' in s['font'] for s in ln['spans'] if s['text'].strip())
        out_lines.append({
            'page': page_num,
            'text': line_str,
            'is_bold': is_bold,
        })
    return out_lines


def clean_cn_spacing(text):
    """Remove PDF kerning/xeCJK spacing artifacts while preserving newlines and option structure."""
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'[ \t]*([①②③④⑤⑥⑦⑧⑨])[ \t]*', r'\1', text)
    cjk_or_punct = r'[\u4e00-\u9fff\u3400-\u4dbf，。、；：？！“”‘’（）《》【】·—…～]'
    text = re.sub(rf'({cjk_or_punct}) +([A-Za-z0-9%"\'+\-×÷=/:()])', r'\1\2', text)
    text = re.sub(rf'([A-Za-z0-9%"\'+\-×÷=/:()]) +({cjk_or_punct})', r'\1\2', text)
    text = re.sub(rf'({cjk_or_punct}) +({cjk_or_punct})', r'\1\2', text)
    text = re.sub(r'[ \t]+([,.:;?!)\]}，。；：？！）】》”’])', r'\1', text)
    text = re.sub(r'([(\[{（【《“‘])[ \t]+', r'\1', text)
    text = re.sub(r'(\d+)\s*:\s*(\d+)', r'\1:\2', text)
    text = re.sub(r'\s*([×÷=])\s*', r' \1 ', text)
    text = re.sub(r'([A-Za-z0-9])\s*\+\s*([A-Za-z0-9])', r'\1 + \2', text)
    text = re.sub(r'([a-z])\s*:\s*([a-z])', r'\1:\2', text)
    text = re.sub(r'[ \t]+([,，。])', r'\1', text)
    text = re.sub(r'（\s*）', '（ ）', text)
    text = apply_exact_fixes(text)
    return '\n'.join(line.strip() for line in text.splitlines()).strip()


def unwrap_paragraph(lines_list, is_stem=False):
    """Join soft-wrapped lines while preserving explicit ①-⑨ item lines inside stems."""
    if not lines_list:
        return ''
    buf = ''
    for raw in lines_list:
        line = raw.strip()
        if not line:
            continue
        if not buf:
            buf = line
            continue
        if is_stem and re.match(r'^[①②③④⑤⑥⑦⑧⑨]', line):
            buf += '\n' + line
        elif re.search(r'[A-Za-z0-9]$', buf) and re.match(r'^[A-Za-z]', line):
            buf += ' ' + line
        else:
            buf += line
    return clean_cn_spacing(buf)


def parse_xiao8_pdf(pdf_path=DEFAULT_PDF_PATH):
    """Parse all 8 mock exam sets (264 questions) from the Xiao 8 PDF."""
    doc = fitz.open(pdf_path)
    raw_lines = []
    # Pages 1-3 (0-indexed 0-2) are cover and TOC; sets begin on page 4 (index 3)
    for pno in range(3, len(doc)):
        raw_lines.extend(extract_page_lines(doc[pno], pno + 1))

    cleaned_lines = []
    for ln in raw_lines:
        txt = ln['text'].replace('公众号：风中羽小易', '').strip()
        if not txt:
            continue
        # Strip Set 6 Q16 Option D inline section-header leak
        if '二、多项选择题；' in txt:
            txt = re.split(r'二、多项选择题；', txt)[0].strip()
        if txt == '中, 至少有两个选项是符合题目要求的。多选、少选或错选均不得分。' and ln['page'] == 96:
            continue
        ln['text'] = txt
        cleaned_lines.append(ln)

    sets = []
    cur_set = None
    cur_q = None
    state = None
    cur_choice_key = None

    def flush_question():
        nonlocal cur_q
        if cur_q is None:
            return
        stem = unwrap_paragraph(cur_q['stem_lines'], is_stem=True)
        choices = {
            k: unwrap_paragraph(cur_q['choice_lines'][k], is_stem=False)
            for k in ('A', 'B', 'C', 'D') if k in cur_q['choice_lines']
        }
        ana = unwrap_paragraph(cur_q['analysis_lines'], is_stem=False)
        ana = re.sub(r'^(?:\(简析\)|（简析）|简析|简称|\))\s*[：:\s]*', '', ana).strip()

        q_no = cur_q['no']
        q_type = 'single' if q_no <= 16 else 'multi'
        cur_set['questions'].append({
            'id': 270000 + (cur_set['set_no'] - 1) * 33 + q_no,
            'no': q_no,
            'type': q_type,
            'type_zh': '单选题' if q_type == 'single' else '多选题',
            'subject': '综合',
            'stem': stem,
            'choices': choices,
            'answer': cur_q['answer'],
            'analysis': '【简析】' + ana if ana else '',
        })
        cur_q = None

    for ln in cleaned_lines:
        txt = ln['text']
        m_set = SET_HEADING_RE.match(txt)
        if m_set:
            flush_question()
            set_no = CN_NUM_MAP[m_set.group(1)]
            cur_set = {
                'set_no': set_no,
                'code': f'mock27-xxr-{set_no}-all',
                'bank_code': f'mock27-xxr-{set_no}',
                'name': f'27肖秀荣八套卷 · 第{set_no}套',
                'series': '肖秀荣八套卷',
                'qCount': 33,
                'questions': [],
            }
            sets.append(cur_set)
            state = None
            continue

        if SECTION_HEADER_RE.match(txt) or (ln['is_bold'] and SECTION_CONT_RE.match(txt)):
            continue

        m_q = Q_START_RE.match(txt)
        if m_q and cur_set is not None:
            q_num = int(m_q.group(1))
            if 1 <= q_num <= 33 and (cur_q is None or q_num == cur_q['no'] + 1):
                flush_question()
                cur_q = {
                    'no': q_num,
                    'stem_lines': [m_q.group(2)],
                    'choice_lines': {},
                    'answer': '',
                    'analysis_lines': [],
                }
                state = 'stem'
                cur_choice_key = None
                continue

        if cur_q is None:
            continue

        m_ans = ANS_HEADER_RE.match(txt)
        if m_ans:
            cur_q['answer'] = m_ans.group(1).strip()
            if m_ans.group(2).strip():
                cur_q['analysis_lines'].append(m_ans.group(2).strip())
            state = 'analysis'
            cur_choice_key = None
            continue

        if state in ('stem', 'choices') and re.match(r'^[A-D]\.\s*(.*)$', txt):
            state = 'choices'
            for chunk in re.split(r'\s{3,}(?=[A-D]\.)', txt):
                mc = re.match(r'^([A-D])\.\s*(.*)$', chunk.strip())
                if mc:
                    cur_choice_key = mc.group(1)
                    cur_q['choice_lines'].setdefault(cur_choice_key, []).append(mc.group(2))
            continue

        if state == 'stem':
            cur_q['stem_lines'].append(txt)
        elif state == 'choices' and cur_choice_key:
            cur_q['choice_lines'][cur_choice_key].append(txt)
        elif state == 'analysis':
            cur_q['analysis_lines'].append(txt)

    flush_question()
    return sets


def build_outputs(pdf_path=DEFAULT_PDF_PATH):
    """Build JSON and frontend JS files and validate completeness."""
    sets = parse_xiao8_pdf(pdf_path)
    assert len(sets) == 8, f'Expected 8 sets, got {len(sets)}'

    chapters = []
    total_q = 0
    answered_q = 0
    for s in sets:
        qs = s['questions']
        assert len(qs) == 33, f"Set {s['set_no']} expected 33 questions, got {len(qs)}"
        for q in qs:
            assert q['stem'], f"Empty stem in Set {s['set_no']} Q{q['no']}"
            assert sorted(q['choices'].keys()) == ['A', 'B', 'C', 'D'], f"Bad choices in S{s['set_no']}Q{q['no']}"
            assert q['answer'], f"Empty answer in Set {s['set_no']} Q{q['no']}"
            assert q['analysis'], f"Empty analysis in Set {s['set_no']} Q{q['no']}"
            total_q += 1
            answered_q += 1
        chapters.append({
            'code': s['code'],
            'bank_code': s['bank_code'],
            'name': s['name'],
            'series': s['series'],
            'qCount': len(qs),
            'questions': qs,
        })

    final_data = {
        'bank_code': 'politics-xiao8-27',
        'bank_name': '考研政治27肖秀荣八套卷（全8套选择题含答案详解）',
        'edition': '27',
        'total_papers': len(chapters),
        'total_questions': total_q,
        'answered_questions': answered_q,
        'chapters': chapters,
    }

    data_dir = os.path.join(BASE_DIR, 'data', 'politics')
    os.makedirs(data_dir, exist_ok=True)
    json_path = os.path.join(data_dir, 'xiao8_27.json')
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(final_data, f, ensure_ascii=False, indent=2)

    js_path = os.path.join(BASE_DIR, 'js', 'politics-xiao8-chapters.js')
    with open(js_path, 'w', encoding='utf-8') as f:
        f.write(
            f'/* 考研政治 27肖秀荣八套卷全量题库数据 '
            f'({len(chapters)}套卷 {total_q}题，含题干、选项、答案与详解) */\n'
        )
        f.write('window.POLITICS_XIAO8_DATA = ')
        json.dump(final_data, f, ensure_ascii=False)
        f.write(';\n')

    print(f'✅ JSON 生成成功: {json_path} ({os.path.getsize(json_path):,} 字节)')
    print(f'✅ JS 生成成功: {js_path} ({os.path.getsize(js_path):,} 字节)')
    print(f'📊 汇总: 共 {len(chapters)} 套试卷，{total_q} 题 ({answered_q}/{total_q} 含标准答案与详解)')


if __name__ == '__main__':
    build_outputs()
