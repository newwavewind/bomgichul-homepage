"""
공무원 영어 앱이 시험지 그림으로 바꾼 지문을 홈페이지에 옮긴다.

앱(cs-english)은 지문이 있는 문항 대부분을 시험지 그림(6배·무손실 webp)으로 보인다.
그 문항은 앱 데이터에서 stem = 발문만, passageImage = 그림, passageText = 지문 글이다.
홈페이지 gong9.json 은 아직 stem 에 「발문 + 빈 줄 + 지문」을 함께 들고 있다.

이 스크립트는 그림 지문 문항만 손댄다(전체 재변환은 하지 않음 — 다른 칸은 그대로).
  stem         → 앱 발문
  passageText  → 앱 지문 글 (화면 읽기·검색용으로 남긴다, 매일 10문제 앱 응답은 이 글을 발문 뒤에 다시 붙인다)
  material     → { image, width, height, passageTextIsTranscript, displayWidth }
  underlines   → 없앤다(밑줄은 그림 안에 있다)

그림: 앱 원본이 글자 위주의 흑백이라 무손실 그대로가 가장 작다(평균 약 100KB).
줄이고 손실 압축하면 오히려 커지거나 흐려진다. 다만 색 화면 캡처처럼 무손실이 큰 것은
0.75배(폭 약 1,450px)·손실 품질 90 으로 다시 만들어 30% 넘게 줄 때만 그쪽을 쓴다.
displayWidth 는 시험지 원래 크기(6배의 1/6)에 2를 곱한 값 — 글자가 본문 글과 비슷한 크기로 보이게.

사용: python3 scripts/sync-english-passage-images.py [앱 폴더]
"""
import json
import os
import sys
from io import BytesIO

from PIL import Image

HOME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/bomgichul-work/cs-english')
DATA = os.path.join(HOME, 'src', 'data', 'english', 'gong9.json')
IMG_OUT = os.path.join(HOME, 'public', 'exam', 'english')
SCALE = 0.75
QUALITY = 90
DISPLAY_PX_PER_PT = 2.0


def build_image(name):
    src = os.path.join(APP, 'public', 'exam-images', name)
    raw = open(src, 'rb').read()
    im = Image.open(BytesIO(raw))
    im.load()
    w, h = im.size
    small = im.convert('RGB').resize((round(w * SCALE), round(h * SCALE)), Image.LANCZOS)
    buf = BytesIO()
    small.save(buf, 'WEBP', quality=QUALITY, method=6)
    lossy = buf.getvalue()
    if len(lossy) < len(raw) * 0.7:
        data, size, kind = lossy, small.size, 'lossy'
    else:
        data, size, kind = raw, (w, h), 'original'
    with open(os.path.join(IMG_OUT, name), 'wb') as f:
        f.write(data)
    return {'width': size[0], 'height': size[1], 'displayWidth': round(w / 6 * DISPLAY_PX_PER_PT), 'kind': kind, 'bytes': len(data), 'raw': len(raw)}


def main():
    text = open(DATA, encoding='utf-8').read()
    payload = json.loads(text)
    by_id = {e['id']: e for e in payload['exams']}
    os.makedirs(IMG_OUT, exist_ok=True)

    app_rows = []
    for series in ('national', 'local'):
        folder = os.path.join(APP, 'src', 'data', 'subjects', series, 'exam')
        for file in sorted(os.listdir(folder)):
            if file.endswith('.json'):
                app_rows.extend(json.load(open(os.path.join(folder, file), encoding='utf-8')))

    images = {}
    changed = same_text = 0
    for q in app_rows:
        if not q.get('passageImage'):
            continue
        exam = by_id[q['id']]
        name = q['passageImage'].split('/')[-1]
        if name not in images:
            images[name] = build_image(name)
        info = images[name]
        passage = q.get('passageText') or ''
        if not passage:
            raise SystemExit(f'{q["id"]}: passageText 가 없다')
        if exam['stem'] == f"{q['stem']}\n\n{passage}" or (exam.get('passageText') == passage and exam['stem'] == q['stem']):
            same_text += 1
        else:
            print('지문 글이 앞과 다르다:', q['id'])
        exam['stem'] = q['stem']
        exam['passageText'] = passage
        exam['material'] = {
            'image': f'/exam/english/{name}',
            'width': info['width'],
            'height': info['height'],
            'passageTextIsTranscript': True,
            'displayWidth': info['displayWidth'],
        }
        exam.pop('underlines', None)
        changed += 1

    # 앱에서 그림을 쓰지 않는 문항이 홈페이지에만 그림을 들고 있으면 알린다
    app_ids = {q['id'] for q in app_rows if q.get('passageImage')}
    for e in payload['exams']:
        if e.get('material') and e['id'] not in app_ids:
            print('앱에는 그림이 없는데 홈페이지에 그림이 있다:', e['id'])

    # 들고 있되 아무 문항도 쓰지 않는 옛 그림은 지운다
    for file in os.listdir(IMG_OUT):
        if file.endswith('.webp') and file not in images:
            os.remove(os.path.join(IMG_OUT, file))
            print('쓰지 않는 그림 지움:', file)

    out = json.dumps(payload, ensure_ascii=False, indent=2) + '\n'
    with open(DATA, 'w', encoding='utf-8') as f:
        f.write(out)

    total = sum(i['bytes'] for i in images.values())
    raw = sum(i['raw'] for i in images.values())
    lossy = [n for n, i in images.items() if i['kind'] == 'lossy']
    print(f'문항 {changed}개(지문 글 그대로 {same_text}개) · 그림 {len(images)}장 {total / 1e6:.1f}MB (앱 원본 {raw / 1e6:.1f}MB)')
    print(f'손실 0.75배로 다시 만든 그림 {len(lossy)}장:', ', '.join(sorted(lossy)))


if __name__ == '__main__':
    main()
