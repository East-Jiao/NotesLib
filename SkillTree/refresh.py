"""检查离线技能树的内容与导航。使用 --write 刷新原文和行号，保留学习进度编号。"""
import argparse
import difflib
import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VAULT = ROOT / 'HydraLib'
TREE = ROOT / 'SkillTree'
CACHE = TREE / 'library/pages.js'
FENCE = re.compile(r'(?ms)^([`~]{3,})[^\n]*\n.*?^\1[ \t]*$|`[^`\n]+`')
LINK = re.compile(r'\[\[HydraLib/([^\n|\]#]+?)(?:#([^\n|\]]+))?\\?(?:\||\]\])')


def fail(message):
    raise SystemExit(message)


def indexed_files():
    for file in sorted(VAULT.rglob('*')):
        relative = file.relative_to(VAULT)
        if any(part.startswith('.') for part in relative.parts):
            continue
        if not file.is_file() or file.suffix.lower() not in {'.md', '.hpp'}:
            continue
        if not file.resolve().is_relative_to(VAULT):
            fail(f'目录外的文件 {file}')
        yield relative.as_posix(), file.read_text(encoding='utf-8-sig')


def align_lines(routes, files):
    """按上次缓存与新原文之间的差异移动行号，保持章节和知识点的标识。"""
    if not CACHE.exists():
        return 0
    previous = {}
    decoder = json.JSONDecoder()
    with CACHE.open(encoding='utf-8-sig') as stream:
        for row in stream:
            if not row.startswith('notebook['):
                continue
            key, end = decoder.raw_decode(row, len('notebook['))
            if key in files and row[end:end+4] == '] = ':
                text = decoder.raw_decode(row, end+4)[0]
                if files[key] != text:
                    previous[key] = text
    lines = {}
    changed = 0

    def move(ref, key):
        nonlocal changed
        if key not in previous or 'line' not in ref:
            return
        if key not in lines:
            old, new = previous[key].split('\n'), files[key].split('\n')
            mapping = {}
            matcher = difflib.SequenceMatcher(None, old, new, autojunk=False)
            for tag, a, b, c, d in matcher.get_opcodes():
                for i in range(a, b):
                    mapping[i] = min(c + min(i-a, max(0, d-c-1)), len(new)-1)
            lines[key] = mapping
        updated = lines[key].get(ref['line'], ref['line'])
        if updated != ref['line']:
            ref['line'] = updated
            changed += 1

    for route in routes:
        for group in route['groups']:
            for chapter in group['chapters']:
                move(chapter, chapter.get('path'))
                for item in chapter['items']:
                    move(item, item.get('path') or chapter.get('path'))
    return changed


def save_text(path, content):
    tmp = path.with_suffix('.tmp')
    tmp.write_bytes(content.encode('utf8'))
    tmp.replace(path)



def check_routes(files, write):
    js = (TREE / 'catalog.js').read_text(encoding='utf-8-sig')
    start, data = js.split('const routes = ', 1)
    routes, end = json.JSONDecoder().raw_decode(data)
    changed = align_lines(routes, files) if write else 0
    assets = json.JSONDecoder().raw_decode(js.split('const assets = ', 1)[1])[0]
    for p in assets:
        if not (VAULT / p).is_file():
            fail(f'缺附件 {p}')
    chapter_ids, owners = set(), set()
    points = 0
    for r in routes:
        if r.get('intro') and r['intro'] not in files:
            fail('缺课程导航 '+r['title'])
        for g in r['groups']:
            for c in g['chapters']:
                if c['id'] in chapter_ids:
                    fail('重复章节 '+c['id'])
                chapter_ids.add(c['id'])
                seen = set()
                for item in c['items']:
                    p = item.get('path') or c['path']
                    if p not in files or item['id'] in seen:
                        fail(f'无效原文或重复编号 {p} {item["id"]}')
                    if not 0 <= item.get('line', 0) <= files[p].count('\n'):
                        fail(f'原文定位超出范围 {p} {item["title"]}')
                    owners.add(p)
                    seen.add(item['id'])
                    points += 1
    for p in files:
        if p.startswith('Documents/') and p.endswith('.md') and p not in owners:
            if not p.endswith(('_目录.md',)):
                fail('课程未登记 '+p)
    print(f'{len(routes)} 条路线，{len(chapter_ids)} 个章节，{points} 个进度项')
    updated = None
    if changed:
        updated = start + 'const routes = ' + json.dumps(routes, ensure_ascii=False, indent=1) + data[end:]
        print(f'原文定位更新 {changed} 处')
    return set(assets), updated


def check_links(files, assets):
    edges = defaultdict(set)
    names = defaultdict(list)
    for file in files:
        parts = file.removesuffix('.md').casefold().split('/')
        for n in range(1,len(parts)+1):
            names['/'.join(parts[-n:])].append(file)
    count = directories = 0
    for p, s in files.items():
        if not p.endswith('.md'):
            continue
        if p.endswith('/_目录.md'):
            directories += 1
            entries = [l for l in s.splitlines() if l.strip()]
            if not entries or not all(re.fullmatch(r'# \[\[[^\[\]\n]+\]\]', l) for l in entries):
                fail(f'目录中应只保留标题双链 {p}')
            for line in entries:
                ref = line[4:-2].split('|')[0]
                if ref.startswith('HydraLib/'):
                    ref = ref[len('HydraLib/'):]
                    target = ref if ref in files else ref+'.md'
                else:
                    candidates = names[ref.casefold()]
                    if len(candidates) != 1:
                        fail(f'目录短链接缺失或同名 {p} {ref}')
                    target = candidates[0]
                if target not in files or target in edges[p]:
                    fail(f'目录有缺失或重复链接 {p} {target}')
                edges[p].add(target)
                count += 1
            continue
        for match in LINK.finditer(FENCE.sub('', s)):
            ref, anchor = (v.rstrip('\\') if v else '' for v in match.groups())
            target = ref if ref in files or ref in assets else ref + '.md'
            if target not in files and target not in assets:
                fail(f'{p} 引用缺失 {target}')
            if anchor and anchor not in re.findall(r'^#+ (.+)', files[target], re.M):
                fail(f'{p} 小节不存在 {target} #{anchor}')
            edges[p].add(target)
            count += 1
    for p in files:
        if not p.startswith('Documents/'):
            continue
        path = Path(p)
        if p == 'Documents/_目录.md':
            continue
        parent = path.parent.parent if path.name == '_目录.md' else path.parent
        toc = (parent / '_目录.md').as_posix()
        if p not in edges[toc]:
            fail(f'目录 {toc} 缺少 {p}')
    found, todo = set(), ['首页.md']
    while todo:
        p = todo.pop()
        if p not in found:
            found.add(p)
            todo.extend(edges[p] - found)
    missing = [p for p in files if p.startswith('Documents/') and p not in found]
    if missing:
        fail(f'首页无法到达 {missing[:10]}')
    print(f'{directories} 个目录，{count} 个库内路径引用，学习资料均可从首页到达')



def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='根据笔记和头文件的变化重建阅读缓存并更新行号')
    args = parser.parse_args()
    files = dict(indexed_files())
    assets, updated = check_routes(files, args.write)
    check_links(files, assets)
    def encode(x):
        return json.dumps(x, ensure_ascii=False)
    content = ''.join(f'notebook[{encode(p)}] = {encode(files[p])};\n' for p in sorted(files))
    if args.write:
        if updated:
            save_text(TREE / 'catalog.js', updated)
        save_text(CACHE, content)
    if CACHE.read_text(encoding='utf-8-sig') != content:
        fail('阅读缓存与原文不同。确认内容后用 --write 刷新。')
    print(f'{len(files)} 份离线原文一致')


if __name__ == '__main__':
    main()
