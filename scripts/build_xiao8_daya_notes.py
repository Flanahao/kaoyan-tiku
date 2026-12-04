r"""Validate all 8 DaYa Xiao8 slide mappings, publish WebP crops to assets, and generate JSON/JS map."""
import json
import os
import shutil
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

SCRATCH = r'C:\Users\Flanagan\.gemini\antigravity\brain\6c02d654-563e-4c6e-8a54-ccd10acb55ec\scratch\daya_xiao8'
BASE_DIR = r'D:\考研题库网站'
ASSETS_BASE = os.path.join(BASE_DIR, 'assets', 'politics', 'xiao8-daya')


def build_label(q_no):
    return f'单{q_no}' if q_no <= 16 else f'多{q_no}'


def main():
    manifest = json.load(open(os.path.join(SCRATCH, 'slides_manifest.json'), encoding='utf-8'))
    os.makedirs(ASSETS_BASE, exist_ok=True)

    notes_map = {}
    summary_rows = []
    total_images = 0
    total_bytes = 0
    total_questions = 0

    for set_no in range(1, 9):
        ch_id = f'pol_mock_mock27_xxr_{set_no}'
        m_path = os.path.join(SCRATCH, 'mappings', f'set{set_no}_mapping.json')
        assert os.path.exists(m_path), f'Missing mapping file: {m_path}'
        mapping = json.load(open(m_path, encoding='utf-8'))

        expected_sids = {s['sid'] for s in manifest[str(set_no)]['slides']}
        seen_mapped = set()
        seen_skipped = {sk['slide'] for sk in mapping.get('skipped', [])}

        set_dir = os.path.join(ASSETS_BASE, f'set{set_no}')
        os.makedirs(set_dir, exist_ok=True)
        # Clean stale files if re-running
        for old_f in os.listdir(set_dir):
            if old_f.endswith('.webp'):
                os.remove(os.path.join(set_dir, old_f))

        ch_notes = {}
        qs_dict = mapping.get('questions', {})
        for q_no in range(1, 34):
            s_list = qs_dict.get(str(q_no), [])
            assert isinstance(s_list, list) and len(s_list) >= 1, f'Set {set_no} Q{q_no} has no slides: {s_list!r}'
            label = build_label(q_no)
            rel_paths = []
            for idx, sid in enumerate(s_list, 1):
                assert sid in expected_sids, f'Set {set_no} unknown slide {sid}'
                seen_mapped.add(sid)
                src_webp = os.path.join(SCRATCH, 'slides', f'set{set_no}', f'{sid}.webp')
                assert os.path.exists(src_webp), f'Missing slide WebP: {src_webp}'
                dst_name = f'q{q_no:02d}_{idx}.webp'
                dst_webp = os.path.join(set_dir, dst_name)
                shutil.copy2(src_webp, dst_webp)
                total_bytes += os.path.getsize(dst_webp)
                total_images += 1
                rel_paths.append(f'assets/politics/xiao8-daya/set{set_no}/{dst_name}')
            ch_notes[label] = rel_paths
            total_questions += 1

        union = seen_mapped | seen_skipped
        assert union == expected_sids, (
            f'Set {set_no} unaccounted slides: missing={sorted(expected_sids - union)}, extra={sorted(union - expected_sids)}'
        )
        notes_map[ch_id] = ch_notes
        summary_rows.append((set_no, len(expected_sids), len(seen_mapped), len(seen_skipped), sum(len(v) for v in ch_notes.values())))

    json_out = os.path.join(BASE_DIR, 'data', 'politics', 'xiao8_daya_notes.json')
    js_out = os.path.join(BASE_DIR, 'js', 'politics-xiao8-daya-notes.js')
    with open(json_out, 'w', encoding='utf-8') as f:
        json.dump(notes_map, f, ensure_ascii=False, indent=2)
    with open(js_out, 'w', encoding='utf-8') as f:
        f.write('window.POLITICS_XIAO8_DAYA_NOTES = ')
        json.dump(notes_map, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')

    for r in summary_rows:
        print(f'Set {r[0]}: total_slides={r[1]}, mapped={r[2]}, skipped={r[3]}, published_imgs={r[4]}')
    print(f'ALL 8 SETS VALIDATED: {total_questions} questions, {total_images} WebPs ({total_bytes / 1024 / 1024:.2f} MB)')
    print(f'Generated {json_out} and {js_out}')


if __name__ == '__main__':
    main()
