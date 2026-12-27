"""从学习笔记中提取已登记的独立 C++17 实验，逐个编译并运行断言。"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
DOCS = HERE.parent / 'HydraLib' / 'Documents'
BLOCK = re.compile(r'(?ms)^```cpp\n(.*?)^```[ \t]*$')


def load_example(entry):
    source = (DOCS / entry['note']).resolve()
    if not source.is_relative_to(DOCS):
        raise ValueError('笔记路径超出目录')
    text = source.read_text(encoding='utf-8-sig')
    for code in BLOCK.findall(text):
        code = code.strip() + '\n'
        if hashlib.sha256(code.encode()).hexdigest() == entry['sha256']:
            return code
    raise ValueError(f'样例有变化，请先检查代码，再更新 cpp_examples.json 的摘要。{source}')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('keyword', nargs='?', default='', help='按笔记路径筛选，如 动态规划')
    cli.add_argument('--list', action='store_true', help='只核对代码块并列出笔记')
    cli.add_argument('--compiler', default='g++', help='g++ 或 clang++ 可执行文件')
    args = cli.parse_args()
    entries = json.loads((HERE / 'cpp_examples.json').read_text(encoding='utf8'))
    samples = [(x['note'], load_example(x)) for x in entries if args.keyword in x['note']]
    if not samples:
        cli.error('没有匹配的样例')
    if args.list:
        for name, _ in samples:
            print(name)
        return
    cxx = shutil.which(args.compiler)
    if not cxx:
        cli.error('未找到 C++ 编译器，请使用 --compiler 指定路径')
    for i, (name, code) in enumerate(samples, 1):
        print(f'[{i}/{len(samples)}] {name}', flush=True)
        with tempfile.TemporaryDirectory(prefix='notes-cpp-') as work:
            src, exe = Path(work) / 'example.cpp', Path(work) / 'example.exe'
            src.write_text(code, encoding='utf8')
            subprocess.run([cxx, '-std=c++17', '-Wall', '-Wextra', '-pedantic-errors',
                            src.name, '-o', exe.name], check=True, timeout=90, cwd=work)
            subprocess.run([str(exe)], check=True, timeout=10, cwd=work, stdin=subprocess.DEVNULL)
    print(f'{len(samples)} 个 C++17 独立示例编译及断言通过')


if __name__ == '__main__':
    main()
