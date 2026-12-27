"""检查离线技能树的内容与导航。仅 --write 会刷新原文缓存，不会修改学习进度和路线。"""
import argparse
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


def check_routes(files):
    js = (TREE / 'catalog.js').read_text(encoding='utf-8-sig')
    routes = json.JSONDecoder().raw_decode(js.split('const routes = ', 1)[1])[0]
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
            if not p.endswith(('学习导航.md', '图片来源说明.md', '_模板与标准.md')):
                fail('课程未登记 '+p)
    print(f'{len(routes)} 条路线，{len(chapter_ids)} 个章节，{points} 个进度项')
    return set(assets)


def check_links(files, assets):
    edges = defaultdict(set)
    count = 0
    for p, s in files.items():
        if not p.endswith('.md'):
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
    found, todo = set(), ['首页.md']
    while todo:
        p = todo.pop()
        if p not in found:
            found.add(p)
            todo.extend(edges[p] - found)
    missing = [p for p in files if p.startswith('Documents/') and p not in found]
    if missing:
        fail(f'首页无法到达 {missing[:10]}')
    print(f'{count} 个库内路径引用，学习资料均可从首页到达')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='由本地 Markdown 与 C++ 头文件重建阅读缓存')
    args = parser.parse_args()
    files = dict(indexed_files())
    assets = check_routes(files)
    check_links(files, assets)
    def encode(x):
        return json.dumps(x, ensure_ascii=False)
    content = ''.join(f'notebook[{encode(p)}] = {encode(files[p])};\n' for p in sorted(files))
    if args.write:
        temp = CACHE.with_suffix('.tmp')
        temp.write_bytes(content.encode('utf8'))
        temp.replace(CACHE)
    if CACHE.read_text(encoding='utf-8-sig') != content:
        fail('阅读缓存与原文不同。确认内容后用 --write 刷新。')
    print(f'{len(files)} 份离线原文一致')


if __name__ == '__main__':
    main()

