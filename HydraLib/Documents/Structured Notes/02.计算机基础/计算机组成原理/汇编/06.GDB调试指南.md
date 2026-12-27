# GDB 概述

GNU Debugger：断点、单步、看内存/寄存器/栈，调试 C/C++ 与**汇编**的主力工具。调试汇编的前提是带调试符号编译：`gcc -g`（`-O0` 让汇编与源码逐行对应）。

```bash
gdb ./a.out               # 调试程序
gdb ./a.out core          # 用 core dump 事后分析崩溃
gdb -p <pid>              # attach 到运行中的进程
gdb --args ./a.out arg1   # 带参数启动
```

# 启动与执行控制

| 命令 | 作用 |
|---|---|
| `run` / `r` | 运行到断点或结束（可重复，参数 `r arg1`） |
| `starti` | 停在**第一条指令**（调试汇编/看程序入口必用） |
| `continue` / `c` | 继续到下一个断点 |
| `next` / `n` | 单步（**跳过**函数调用，源码级） |
| `step` / `s` | 单步（**进入**函数） |
| **`nexti` / `ni`** | 单步一条**指令**（跳过 call） |
| **`stepi` / `si`** | 单步一条指令（进入 call） |
| `finish` | 执行到当前函数返回（看返回值 `$rax`） |
| `until` | 执行到当前行之后（跳出循环常用） |
| Ctrl-C | 中断运行中的程序 |

调试汇编时：`si`/`ni` 配合 `display/i $pc`（每步自动显示当前指令）。

# 断点

```gdb
break main            # 按函数
break test.c:15       # 按文件:行
break *0x401136       # 按**地址**（汇编调试主要方式，星号必须加）
break *myadd          # 按符号第一条指令
break 15 if x == 3    # 条件断点
tbreak *0x401136      # 一次性断点
info breakpoints      # 查看所有断点
disable 2 / enable 2 / delete 2
watch var             # 数据变化断点（写监视点）
rwatch var            # 读监视点
catch syscall write   # 捕获系统调用
```

# 查看寄存器、内存、反汇编

### 寄存器
```gdb
info registers              # 全部通用寄存器 + flags
info registers rax rsp rip  # 指定寄存器
p/x $rax                    # 打印单个（p/x 十六进制）
p/t $eflags                 # 二进制看标志位
p/d $eflags & 0x41          # ZF/CF 位判断
```

### 内存 x 命令（核心）
格式：`x/NFU 地址`（N=数量，F=格式，U=单位）
```gdb
x/4xb 0x7fff...     # 4 个十六进制字节：0x78 0x56 0x34 0x12 （小端！）
x/8xg $rsp          # 8 个 64 位字（看栈）
x/16xb $rsp         # 16 字节逐字节看
x/s $rdi            # 按 C 字符串读（rdi 常是参数指针）
x/4i $rip           # 反汇编接下来 4 条指令（下同 $pc）
x/20i myadd         # 反汇编某函数开头 20 条
x/4dw addr          # 4 个十进制 int
x/2xw addr          # 2 个 32 位字（小端验证：12 34 56 78 → 0x78563412）
```
单位：b(1B) h(2B) w(4B) g(8B)；格式：x(十六进制) d(十进制) u(无符号) t(二进制) c(字符) s(字符串) i(指令)。

### 反汇编
```gdb
disassemble                 # 当前函数
disassemble /r              # 连机器码字节一起显示
disassemble myadd
set disassembly-flavor intel   # AT&T → Intel 语法（写进 ~/.gdbinit 一劳永逸）
```

# 查看栈与调用链

```gdb
backtrace / bt          # 调用链：#0 f() #1 main() ...
bt full                 # 带各层局部变量
frame 1 / f 1           # 切换到第 1 层栈帧
up / down               # 层间移动
info frame              # 当前帧细节：保存的 rip/rbp、参数地址
info args / info locals # 参数与局部变量
```

# 打印与修改变量/表达式

```gdb
print x                 # 打印变量
print/x buf[3]          # 十六进制
print sizeof(struct S)
print arr @ 5           # 把内存当数组打印（首地址+5个元素）
set var x = 42          # 改变量
set {int}0x7fff... = 42 # 直接改内存
set $pc = *0x401200     # 改 rip（跳转执行流，慎用）

display/i $pc           # 每次停下自动显示当前指令（汇编调试必备）
undisplay               # 取消
```

# TUI 可视化模式（强烈推荐）

```gdb
layout asm              # 汇编窗口
layout regs             # 寄存器窗口（单步时高亮变化的寄存器）
layout src              # 源码窗口
layout split            # 源码+汇编
tui enable / Ctrl-X A   # 开关 TUI
focus regs              # 翻页焦点切换（PgUp/PgDn 给哪个窗口）
winheight src +5        # 调整窗口高度
```
汇编调试黄金组合：`layout split` + `layout regs` + `set disassembly-flavor intel` + `display/i $pc`。

# 实战：调试一个段错误

```gdb
$ gdb ./a.out
(gdb) run
Program received signal SIGSEGV, Segmentation fault.
0x000000000040114a in f (p=0x0) at test.c:8
(gdb) bt                     # 1. 谁调用进来的
#0 f (p=0x0) ...             # p 是空指针 → 定位根因
#1 main () at test.c:16
(gdb) frame 1
(gdb) info locals            # 2. 看现场变量
(gdb) print p                # 3. 打印可疑值
$1 = 0x0
(gdb) disassemble            # 4. 看崩溃点指令（哪条访存炸了）
(gdb) x/4xg $rsp             # 5. 看栈现场
```
汇编级排错三板斧：崩溃时先 `info registers rip` 找位置 → `x/i $rip` 看指令 → 检查该指令用到的寄存器指向的内存（`x/... $rax`）。

# 自动化与其他

```gdb
# 批处理脚本（CI/快速分析）
gdb -batch -ex run -ex bt ./a.out

# 命令序列：命中断点自动执行
(gdb) break *0x401136
(gdb) commands
Type commands for breakpoint(s) 1: printf "rax=%p\n", $rax
>continue
>end

# ~/.gdbinit 常驻配置
set disassembly-flavor intel
set pagination off
layout split
```

| 场景 | 工具搭配 |
|---|---|
| 只想快速看崩溃栈 | `gdb -batch -ex run -ex bt` |
| 读不懂某段反汇编 | TUI layout split + si 单步 + regs 窗口 |
| 找谁改了内存 | watch 变量 / watch *(long*)0x地址 |
| 看系统调用 | catch syscall / strace |

# 注意事项

- ❌ 编译忘了 `-g`（没有符号，bt/break main 全失效）；`-O2` 优化会打乱行号对应，学习期用 `-O0 -g`
- ❌ `break 0x401136` 少写星号（GDB 会当成行号报错）；内存地址断点必须 `break *0x...`
- ❌ 看 `x/4xb` 输出当大端读（x86 小端，字节逆序才是真值）
- ❌ ASLR 让地址每次不同（分析布局时 `set disable-randomization on` 是 GDB 默认已关）
- ❌ `si` 和 `n` 混着用（一个是**指令**级、一个是**源码**级，步幅完全不同）
- ✅ 效率技巧：常用命令打首字母即可（b/bt/c/p/x/disas），Ctrl-X A 随时开关 TUI
