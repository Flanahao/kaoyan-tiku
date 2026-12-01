"""Compile verified batches of 27 Xiao Xiurong Shizheng 190 into standard Politics JSON/JS files."""

import glob
import json
import os
import re
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = r'D:\考研题库网站'
WORK_DIR = r'C:\Users\Flanagan\.gemini\antigravity\brain\6c02d654-563e-4c6e-8a54-ccd10acb55ec\scratch\shizheng190'

FORBIDDEN_SUBSTRINGS = (
    '研大', '1931637888', '公众号', '背诵手册', '习题190',
    '纳人', '进人', '深人', '注人', '融人', '迈人', '列人', '嵌人', '投人', '收人',
    '不解奋斗', '栖牲', '滤沱', '会唔', '一—', '一一', '22026', '威镊', '福社',
    '函待', '叮瞩', '壁画', '引引领', '全覆盖盖', '\x00', '\ufffd',
)


def load_verified_batches():
    """Load batch_1_out.json..batch_8_out.json and verified_answers.json."""
    ans_path = os.path.join(WORK_DIR, 'verified_answers.json')
    with open(ans_path, 'r', encoding='utf-8') as f:
        verified_answers = json.load(f)

    assert len(verified_answers.get('single', {})) == 46, 'Expected 46 verified single answers'
    assert len(verified_answers.get('multi', {})) == 147, 'Expected 147 verified multi answers'

    raw_items = []
    for k in range(1, 9):
        b_path = os.path.join(WORK_DIR, f'batch_{k}_out.json')
        with open(b_path, 'r', encoding='utf-8') as f:
            b_data = json.load(f)
        qs = b_data.get('questions', [])
        raw_items.extend(qs)

    single_map = {}
    multi_map = {}
    ans_mismatches = []

    for q in raw_items:
        q_type = q.get('type')
        q_no = int(q.get('no'))
        target_map = single_map if q_type == 'single' else multi_map
        assert q_no not in target_map, f'Duplicate {q_type} Q{q_no}'

        v_ans = verified_answers[q_type][str(q_no)]
        b_ans = ''.join(sorted(set(re.findall(r'[A-D]', str(q.get('answer', '')).upper()))))
        if b_ans != v_ans:
            ans_mismatches.append((q_type, q_no, b_ans, v_ans))
            q['answer'] = v_ans
            # Keep analysis header consistent if answer differed from draft
            ana = q.get('analysis', '')
            if ana.startswith('【参考答案】'):
                ana = re.sub(r'^【参考答案】[A-D]*', f'【参考答案】{v_ans}', ana, count=1)
                q['analysis'] = ana

        target_map[q_no] = q

    if ans_mismatches:
        print(f'Synced {len(ans_mismatches)} answer diffs with verified_answers.json: {ans_mismatches}')

    single_list = [single_map[i] for i in range(1, 47)]
    multi_list = [multi_map[i] for i in range(1, 148)]
    return single_list, multi_list, verified_answers


def load_existing_politics_ids():
    """Collect IDs from existing politics JSON datasets to guarantee zero collisions."""
    existing = set()
    for p in glob.glob(os.path.join(BASE_DIR, 'data', 'politics', '*.json')):
        if os.path.basename(p) == 'shizheng190_27.json':
            continue
        try:
            with open(p, 'r', encoding='utf-8') as f:
                data = json.load(f)
            if isinstance(data, dict) and isinstance(data.get('chapters'), list):
                for ch in data['chapters']:
                    for q in ch.get('questions', []):
                        if q.get('id') is not None:
                            existing.add(q['id'])
        except Exception:
            pass
    return existing


def format_question(raw_q, q_id):
    """Build canonical politics question object."""
    q_type = raw_q['type']
    q_no = int(raw_q['no'])
    choices = {k: str(raw_q['choices'][k]).strip() for k in ('A', 'B', 'C', 'D')}
    ans = ''.join(sorted(set(re.findall(r'[A-D]', str(raw_q['answer']).upper()))))
    return {
        'id': q_id,
        'no': q_no,
        'type': q_type,
        'type_zh': '单选题' if q_type == 'single' else '多选题',
        'subject': '时政190',
        'stem': str(raw_q['stem']).strip(),
        'choices': choices,
        'answer': ans,
        'analysis': str(raw_q['analysis']).strip(),
    }


def audit_questions(questions, existing_ids):
    """Run strict text, punctuation, balance, answer, and uniqueness checks."""
    anomalies = []
    seen_ids = set()

    for q in questions:
        tag = f"{q['type']} Q{q['no']} (id={q['id']})"
        if q['id'] in existing_ids or q['id'] in seen_ids:
            anomalies.append(f'{tag}: ID collision')
        seen_ids.add(q['id'])

        if q['type'] == 'single':
            if not re.match(r'^[A-D]$', q['answer']):
                anomalies.append(f'{tag}: invalid single answer {q["answer"]!r}')
        else:
            if not re.match(r'^[A-D]{2,4}$', q['answer']):
                anomalies.append(f'{tag}: invalid multi answer {q["answer"]!r}')

        if len(q['stem']) < 8:
            anomalies.append(f'{tag}: stem too short: {q["stem"]!r}')
        if len(q['analysis']) < 15 or not q['analysis'].startswith('【参考答案】'):
            anomalies.append(f'{tag}: invalid analysis: {q["analysis"][:30]!r}')

        for opt in ('A', 'B', 'C', 'D'):
            val = q['choices'].get(opt, '')
            if not val:
                anomalies.append(f'{tag}: empty option {opt}')
            if re.match(r'^[A-D][.．、]', val):
                anomalies.append(f'{tag}: option {opt} has leading prefix: {val[:20]!r}')

        fields = [('stem', q['stem']), ('analysis', q['analysis'])] + [
            (f'opt_{k}', q['choices'][k]) for k in ('A', 'B', 'C', 'D')
        ]
        for fname, txt in fields:
            normalized_for_ocr_scan = txt.replace('促进人', '')
            for bad in FORBIDDEN_SUBSTRINGS:
                if bad in normalized_for_ocr_scan:
                    anomalies.append(f'{tag} {fname}: forbidden substring {bad!r} in {txt[:60]!r}')
            for ch in txt:
                if 0xE000 <= ord(ch) <= 0xF8FF:
                    anomalies.append(f'{tag} {fname}: PUA char {hex(ord(ch))}')
            if txt.count('“') != txt.count('”'):
                anomalies.append(f'{tag} {fname}: unbalanced quotes “” in {txt}')
            if txt.count('《') != txt.count('》'):
                anomalies.append(f'{tag} {fname}: unbalanced 《》 in {txt}')
            if txt.count('（') != txt.count('）'):
                anomalies.append(f'{tag} {fname}: unbalanced （） in {txt}')
            if re.search(r'[*_`~\[\]<>#|\\$]', txt):
                anomalies.append(f'{tag} {fname}: markdown/latex special char in {txt[:60]!r}')

    return anomalies


def build_outputs():
    single_raw, multi_raw, _ = load_verified_batches()
    existing_ids = load_existing_politics_ids()

    single_qs = [format_question(q, 271001 + i) for i, q in enumerate(single_raw)]
    multi_qs = [format_question(q, 271047 + i) for i, q in enumerate(multi_raw)]
    all_qs = single_qs + multi_qs

    assert len(single_qs) == 46, f'Expected 46 single questions, got {len(single_qs)}'
    assert len(multi_qs) == 147, f'Expected 147 multi questions, got {len(multi_qs)}'
    assert [q['no'] for q in single_qs] == list(range(1, 47))
    assert [q['no'] for q in multi_qs] == list(range(1, 148))

    anomalies = audit_questions(all_qs, existing_ids)
    if anomalies:
        print(f'❌ Audit found {len(anomalies)} anomalies:')
        for a in anomalies:
            print(' ', a)
        sys.exit(1)

    chapters = [
        {
            'code': 'sz190-single-1-46',
            'name': '单选题（第1-46题）',
            'qCount': len(single_qs),
            'questions': single_qs,
        },
        {
            'code': 'sz190-multi-1-50',
            'name': '多选题（第1-50题）',
            'qCount': 50,
            'questions': multi_qs[0:50],
        },
        {
            'code': 'sz190-multi-51-100',
            'name': '多选题（第51-100题）',
            'qCount': 50,
            'questions': multi_qs[50:100],
        },
        {
            'code': 'sz190-multi-101-147',
            'name': '多选题（第101-147题）',
            'qCount': 47,
            'questions': multi_qs[100:147],
        },
    ]

    final_data = {
        'bank_code': 'politics-shizheng190-27',
        'bank_name': '27肖秀荣时政190题（背诵手册下册习题190全量含答案详解）',
        'edition': '27',
        'total_chapters': len(chapters),
        'total_questions': len(all_qs),
        'answered_questions': len(all_qs),
        'chapters': chapters,
    }

    data_dir = os.path.join(BASE_DIR, 'data', 'politics')
    os.makedirs(data_dir, exist_ok=True)
    json_path = os.path.join(data_dir, 'shizheng190_27.json')
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(final_data, f, ensure_ascii=False, indent=2)

    js_path = os.path.join(BASE_DIR, 'js', 'politics-shizheng190-chapters.js')
    with open(js_path, 'w', encoding='utf-8') as f:
        f.write(
            f'/* 考研政治 27肖秀荣时政190题全量题库数据 '
            f'({len(chapters)}章 共{len(all_qs)}题：单选46+多选147，含题干、选项、答案与详解) */\n'
        )
        f.write('window.POLITICS_SHIZHENG190_DATA = ')
        json.dump(final_data, f, ensure_ascii=False)
        f.write(';\n')

    print(f'✅ JSON 生成成功: {json_path} ({os.path.getsize(json_path):,} 字节)')
    print(f'✅ JS 生成成功: {js_path} ({os.path.getsize(js_path):,} 字节)')
    print(f'📊 汇总: 共 {len(chapters)} 章，{len(all_qs)} 题 (单选46 + 多选147，零异常，100% 含标答与解析)')


if __name__ == '__main__':
    build_outputs()
