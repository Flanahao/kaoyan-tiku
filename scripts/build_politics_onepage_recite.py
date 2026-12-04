r"""Build D:\考研题库网站\data\politics\onepage_recite.json and js\politics-onepage-data.js."""
import json
import os
import re
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

SCRATCH = r'C:\Users\Flanagan\.gemini\antigravity\brain\6c02d654-563e-4c6e-8a54-ccd10acb55ec\scratch\onepage_recite'
BASE_DIR = r'D:\考研题库网站'


def normalize_choice_dict(options):
    choices = {}
    if isinstance(options, list):
        for opt in options:
            letter = str(opt.get('letter', '')).strip().upper()
            text = str(opt.get('text', '')).strip()
            if letter in ('A', 'B', 'C', 'D') and text:
                choices[letter] = text
    elif isinstance(options, dict):
        for k in ('A', 'B', 'C', 'D'):
            v = str(options.get(k, '')).strip()
            if v:
                choices[k] = v
    return choices


def normalize_answer(ans_raw):
    letters = re.findall(r'[A-D]', str(ans_raw or '').upper())
    return ''.join(sorted(set(letters)))


def main():
    kn_raw = json.load(open(os.path.join(SCRATCH, 'knowledge_raw.json'), encoding='utf-8'))
    qs_raw = json.load(open(os.path.join(SCRATCH, 'questions_raw.json'), encoding='utf-8'))

    cloze_by_id = {}
    for b_idx in range(1, 5):
        b_path = os.path.join(SCRATCH, 'cloze_batches', f'batch_{b_idx}_out.json')
        items = json.load(open(b_path, encoding='utf-8'))
        for item in items:
            cloze_by_id[item['id']] = item

    points = []
    linked_qids = []
    seen_qids = set()

    for part in kn_raw['parts']:
        p_name = part['name']
        for th in part['themes']:
            th_name = th['name']
            for pt in th['points']:
                kp_id = pt['id']
                src_idx = int(pt['sourceIndex'])
                cl_item = cloze_by_id.get(kp_id)
                assert cl_item, f'Missing cloze output for {kp_id} (KP{src_idx:03d})'
                cloze_html = cl_item['clozeHtml']
                if kp_id != 'MN037':
                    assert 'rc-cloze' in cloze_html, f'Missing .rc-cloze in {kp_id}'

                qids = list(pt.get('questionIds') or [])
                for qid in qids:
                    if qid not in seen_qids:
                        seen_qids.add(qid)
                        linked_qids.append(qid)

                src_html = (pt.get('sourceHtml') or '').replace(
                    'src="embedded-image"',
                    'src="assets/politics/onepage/shi-gang-overview.png"'
                )
                points.append({
                    'id': kp_id,
                    'sourceIndex': src_idx,
                    'part': pt.get('part') or p_name,
                    'theme': pt.get('theme') or th_name,
                    'prompt': pt['prompt'],
                    'text': pt.get('text') or '',
                    'sourceHtml': src_html,
                    'clozeHtml': cloze_html,
                    'questionIds': qids,
                })

    points.sort(key=lambda x: x['sourceIndex'])
    assert len(points) == 100, f'Expected 100 points, got {len(points)}'
    assert [p['sourceIndex'] for p in points] == list(range(1, 101))

    norm_questions = {}
    for qid in linked_qids:
        rq = qs_raw[qid]
        ans = normalize_answer(rq.get('answer'))
        choices = normalize_choice_dict(rq.get('options'))
        kind = str(rq.get('kind') or '')
        is_multi = ('多选' in kind) or len(ans) > 1
        q_type = 'multi' if is_multi else 'single'
        norm_questions[qid] = {
            'id': qid,
            'label': str(rq.get('label') or qid),
            'displayLabel': str(rq.get('displayLabel') or rq.get('label') or qid),
            'sourceType': str(rq.get('sourceType') or ('真题' if re.match(r'^[\u4e00-\u9fff]?(?:19|20)\d{2}-', str(rq.get('label', ''))) else '模拟题')),
            'part': str(rq.get('part') or ''),
            'type': q_type,
            'type_zh': '多选题' if q_type == 'multi' else '单选题',
            'stem': str(rq.get('stem') or '').strip(),
            'choices': choices,
            'answer': ans,
            'analysis': str(rq.get('explanation') or '').strip(),
        }
        assert norm_questions[qid]['stem'], f'Empty stem for {qid}'
        assert len(choices) >= 2, f'Insufficient choices for {qid}'
        assert ans, f'Empty answer for {qid}'

    overview_png = os.path.join(BASE_DIR, 'assets', 'politics', 'onepage', 'shi-gang-overview.png')
    assert os.path.exists(overview_png), f'Missing {overview_png}'

    out_payload = {
        'bank_code': 'politics-onepage-recite-27',
        'bank_name': '27考研政治一页纸背诵工作台（100考点+729关联真题模拟题）',
        'total_points': len(points),
        'total_questions': len(norm_questions),
        'points': points,
        'questions': norm_questions,
    }

    json_out = os.path.join(BASE_DIR, 'data', 'politics', 'onepage_recite.json')
    js_out = os.path.join(BASE_DIR, 'js', 'politics-onepage-data.js')
    with open(json_out, 'w', encoding='utf-8') as f:
        json.dump(out_payload, f, ensure_ascii=False, indent=2)
    with open(js_out, 'w', encoding='utf-8') as f:
        f.write('window.POLITICS_ONEPAGE_DATA = ')
        json.dump(out_payload, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')

    print(f'Built {json_out} ({os.path.getsize(json_out):,} bytes)')
    print(f'Built {js_out} ({os.path.getsize(js_out):,} bytes)')
    print(f'Points: {len(points)}, Linked Questions: {len(norm_questions)}')


if __name__ == '__main__':
    main()
