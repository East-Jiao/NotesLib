# NEMU PA2 指令系统 — 知识点与任务全解

> [!info] 本文档说明
> 依据天津大学《计算机系统综合实践》PA2 实验指导书（PA2-指令系统.pdf）、5 份课件（PA2.pptx / PA2-elf.pptx / PA2-loader-rev.pptx / NEMU指令执行流程分析.pdf）以及 **NEMU2021 框架源码逐文件核对**后整理，并经 NJU ICS-PA 官方 GitBook 交叉验证。所有文件路径、函数名、宏名均以本仓库实际代码为准。
>
> 评分占比：**阶段1 占 20%，阶段2 占 50%，阶段3 占 10%，阶段4 占 20%**，选做不计分。预计 48 小时 / 约 750 行代码。
>
> [!success] 完成状态
> 本文档同时是本仓库 PA2 实现的**实现记录与教程**。截至最后一次提交，五个阶段全部完成并实测通过：
> **30/30 测试用例在非 kernel 环境（`MODE=user`）下 HIT GOOD TRAP，30/30 在 kernel 加载环境（`MODE=kernel`）下 HIT GOOD TRAP**，阶段3 的 `p *(test_data + 12)` 返回 `0x7fffffff`。实测数据与复现命令见 [0.0 节](#00-完成状态与验证结果实测)。

---

## 目录

- [[HydraLib/Documents/Project Notes/NEMU/PA2#0 PA2 总览与工作流|0 PA2 总览与工作流]]
  - [[HydraLib/Documents/Project Notes/NEMU/PA2#0.0 完成状态与验证结果（实测）|0.0 完成状态与验证结果（实测）]] ← **先看这里**
  - [[HydraLib/Documents/Project Notes/NEMU/PA2#0.3 日常工作流|0.3 日常工作流]] 中的「两种运行环境：`MODE=user` 与 `MODE=kernel`」
- [[HydraLib/Documents/Project Notes/NEMU/PA2#1 核心知识点|1 核心知识点]]
- [[HydraLib/Documents/Project Notes/NEMU/PA2#2 必做任务1：运行用户程序 mov-c（阶段1）|2 必做任务1：运行用户程序 mov-c（阶段1）]]
- [[HydraLib/Documents/Project Notes/NEMU/PA2#3 必做任务2：实现更多指令（阶段2，占50%，工作量最大）|3 必做任务2：实现更多指令（阶段2）]]
  - [[HydraLib/Documents/Project Notes/NEMU/PA2#3.2 实际新建/改写的文件|3.2 实际新建/改写的文件]]
  - [[HydraLib/Documents/Project Notes/NEMU/PA2#3.3 opcode_table 填写总清单|3.3 opcode_table 填写总清单]]
  - [[HydraLib/Documents/Project Notes/NEMU/PA2#3.7 实测补齐：静态统计之外的指令|3.7 实测补齐：静态统计之外的指令]] ← **踩坑记录**
- [[HydraLib/Documents/Project Notes/NEMU/PA2#4 必做任务3：实现 binary scaling / FLOAT（阶段2）|4 必做任务3：实现 binary scaling / FLOAT（阶段2）]]
- [[HydraLib/Documents/Project Notes/NEMU/PA2#5 必做任务4：表达式求值支持变量（阶段3）|5 必做任务4：表达式求值支持变量（阶段3）]]
- [[HydraLib/Documents/Project Notes/NEMU/PA2#6 选做任务1：bt 命令打印栈帧链（阶段3）|6 选做任务1：bt 命令打印栈帧链（阶段3）]]
- [[HydraLib/Documents/Project Notes/NEMU/PA2#7 必做任务5：实现 loader（阶段4）|7 必做任务5：实现 loader（阶段4）]]
- [[HydraLib/Documents/Project Notes/NEMU/PA2#8 选做任务2：print-FLOAT 运行时劫持（了解思想即可）|8 选做任务2：print-FLOAT 运行时劫持（了解思想即可）]]
- [[HydraLib/Documents/Project Notes/NEMU/PA2#9 六道思考题要点|9 六道思考题要点]]
- [[HydraLib/Documents/Project Notes/NEMU/PA2#10 常见坑与调试技巧|10 常见坑与调试技巧]]
  - [[HydraLib/Documents/Project Notes/NEMU/PA2#10.1 高频坑（按踩雷概率排序）|10.1 高频坑（按踩雷概率排序）]] 的 18-23 条：写代码时才会撞上的坑
- [[HydraLib/Documents/Project Notes/NEMU/PA2#11 提交要求与自查表|11 提交要求与自查表]]
  - [[HydraLib/Documents/Project Notes/NEMU/PA2#11.1 自查表（✅ = 本次已实测通过）|11.1 自查表（✅ = 本次已实测通过）]]
  - [[HydraLib/Documents/Project Notes/NEMU/PA2#11.2 本仓库改动清单（写报告时的"我做了什么"）|11.2 本仓库改动清单（写报告时的"我做了什么"）]]

---

# 0 PA2 总览与工作流

## 0.0 完成状态与验证结果（实测）

### 五个阶段的完成情况

| 阶段 | 内容 | 分值 | 状态 | 产出 |
|---|---|---|---|---|
| 阶段1 | helper 函数 + 跑通 mov-c | 20% | ✅ | `obj/testcase/mov-c` → HIT GOOD TRAP |
| 阶段2 | 实现更多指令 + FLOAT 定点化 | 50% | ✅ | 30/30 用例 PASS；`FLOAT.o` 中 x87 指令数 = 0 |
| 阶段3 | 调试器变量支持 + `bt` | 10% | ✅ | `p *(test_data + 12)` = `0x7fffffff` |
| 阶段4 | kernel 中实现 loader | 20% | ✅ | 30/30 用例在 kernel 加载后 PASS |
| 选做2 | print-FLOAT 运行时劫持 | 不计分 | ⬜ 未做 | 见第 8 节的思路 |

### 实测记录

```
MODE=user   （非 kernel 环境，测试用例链接在 0x100000）
  add fact if-else max mul-longlong quick-sort struct to-lower-case
  add-longlong fib integral min3 pascal select-sort sub-longlong wanshu
  bit gotbaha leap-year mov-c prime shuixianhua sum bubble-sort hello-str
  matrix-mul-small movsx quadratic-eq string switch
  → 30/30 PASS

MODE=kernel （NEMU 先跑 kernel，由 loader 加载测试用例，链接在 0x800000）
  → 同上 30 个用例 30/30 PASS

阶段3：ENTRY=obj/testcase/add，输入 p *(test_data + 12) → 0x7fffffff ✓
       输入 p test_data → 0x1000c0（与 readelf 符号表 Value 一致）✓
```

一键复现（在 docker 容器内执行）：

```bash
cd NEMU2021

# 阶段1-3：非 kernel 环境
make clean-testcase && make testcase
for t in add fact if-else max mul-longlong quick-sort struct to-lower-case \
         add-longlong fib integral min3 pascal select-sort sub-longlong wanshu \
         bit gotbaha leap-year mov-c prime shuixianhua sum bubble-sort hello-str \
         matrix-mul-small movsx quadratic-eq string switch; do
    objcopy -S -O binary obj/testcase/$t entry      # 让 NEMU 直接跑用户程序
    printf "c\nq\n" | ./obj/nemu/nemu obj/testcase/$t | grep -q "HIT GOOD TRAP" \
        && echo "$t PASS" || echo "$t FAIL"
done

# 阶段4：kernel 加载环境（两个模式链接地址不同，必须 clean-testcase 重编）
make clean-testcase && make MODE=kernel testcase && make MODE=kernel entry
for t in ...同样的 30 个...; do
    printf "c\nq\n" | ./obj/nemu/nemu obj/testcase/$t | grep -q "HIT GOOD TRAP" ...
done
```

> [!warning] 两种模式必须重编测试用例
> `MODE=user` 与 `MODE=kernel` 的 `testcase_LDFLAGS` 不同（0x100000 vs 0x800000），而 make 的依赖里没有链接脚本，**切换模式后必须 `make clean-testcase`**，否则会沿用旧地址的二进制，表现为大面积 FAIL。

## 0.1 五个阶段

| 阶段 | 内容 | 任务 | 占比 |
|---|---|---|---|
| 阶段1 | 编写 helper 函数，运行第一个 C 程序 mov-c | 必做1 | 20% |
| 阶段2 | 实现更多指令 + 浮点数定点化 FLOAT | 必做2、必做3 | 50% |
| 阶段3 | 完善简易调试器（变量支持 / bt 栈帧链） | 必做4、选做1 | 10% |
| 阶段4 | 在 kernel 中实现 loader | 必做5 | 20% |
| 最后 | 运行时劫持 print-FLOAT | 选做2 | 不计分 |

## 0.2 开始前的 git 准备

```bash
cd NEMU2021
git commit --allow-empty -am "before starting PA2"   # 若有未提交内容
git checkout master
git merge pa1
git checkout -b pa2
```

> [!warning] git log 是独立完成实验的最有力证据
> 指导书明确说明：**合理的手动 git 提交记录**用于证明独立完成；出现 git head 损毁视为抄袭。每完成一个小任务就 commit 一次，写清 commit message。

## 0.3 日常工作流

```bash
# 1. 改 Makefile 里的 USERPROG 选择测试用例
USERPROG := obj/testcase/mov-c

make run        # 编译 NEMU + 测试用例并运行（会自动 git commit "run"）
make test       # 阶段4之后：自动跑所有测试用例（依赖 loader）
make gdb        # 用 gdb 调试 NEMU 本身
make cpp        # 生成 nemu/src/cpu/{decode,exec} 下源文件的宏展开结果(.i)，看宏神器
make clean      # 清理（注意：不提交 .i 和 obj/）
make submit     # 打包成 学号-PA2.zip 提交
```

### 两种运行环境：`MODE=user` 与 `MODE=kernel`

NEMU 启动时只认一个事实：**把文件 `entry` 当作裸二进制加载到 0x100000，然后从 0x100000 开始执行**（`nemu/src/monitor/monitor.c` 的 `load_entry()`）。`entry` 里装什么，就决定了运行环境：

| MODE | `entry` 的内容 | 测试用例链接地址 | 对应阶段 |
|---|---|---|---|
| `user`（默认） | 用户程序本身（`objcopy -S -O binary $(USERPROG) entry`） | 0x100000（`testcase/user.ld`） | 阶段1-3 |
| `kernel` | kernel（`objcopy -S -O binary obj/kernel/kernel entry`） | 0x800000（`-Ttext-segment=0x00800000`） | 阶段4 |

```bash
# 阶段1-3：NEMU 直接跑用户程序
make run                                  # 等价于 MODE=user run
MODE=user make test

# 阶段4：NEMU 先跑 kernel，kernel 里的 loader 再把用户程序搬进内存
make clean-testcase                       # ★ 切换模式必须重编测试用例
make MODE=kernel testcase
make MODE=kernel entry                    # entry 由 obj/kernel/kernel 生成
./obj/nemu/nemu obj/testcase/add
```

`MODE` 由工程根 `Makefile` 定义并向下传给 `testcase/Makefile.part`：

```makefile
MODE ?= user
ifeq ($(MODE),kernel)
ENTRY := $(kernel_BIN)
else
ENTRY := $(USERPROG)
endif
```

> [!warning] 为什么必须切换链接地址
> kernel 自己被加载到 0x100000，用户程序若也链接在 0x100000 就会互相覆盖。所以 kernel 模式下用户程序必须链接到别处（本仓库取 0x800000，见 `testcase/Makefile.part`），并让 loader 按 `p_vaddr` 搬到内存。两种模式是**互斥的链接配置**，不能同时满足，故用 `MODE` 显式切换。

### 出错时怎么查

遇到 `invalid opcode(eip = 0x...)`：拿 eip 去 `obj/testcase/xxx.txt`（反汇编文件，编译测试用例时自动生成）里对照——**两种可能：指令没实现 vs 实现有错**。

> [!tip] `inv` 的信息被 assert 吞掉了怎么办
> `inv` 会先 printf 出 eip 和指令字节，但紧跟的 `assert(0)` 会让 stdio 缓冲来不及刷新，输出可能整段丢失。此时改用 `log.txt`：`Log_write` 是写到文件的，`tail log.txt` 能拿到**最后一条成功执行的指令**，那么"坏指令"就是它的下一条——用 `objdump -d` 的反汇编对这个地址即可确定 opcode。

---

# 1 核心知识点

## 1.1 x86 (IA-32) 指令格式

x86 是 **CISC（复杂指令集计算机）**：变长指令字，一条指令能干的事多，代码密度高（与之相对的是 RISC：指令少、长度固定、格式统一）。

一条指令由 6 部分组成（**只有 opcode 必定出现**）：
`[操作码 Opcode] + [ModR/M] + [SIB] + [位移 Displacement] + [立即数 Immediate]`
```
+---------+---------+---------+---------+---------+---------------+-----------+
| Instr.  | Addr.   | Operand | Segment | Opcode  | ModR/M | SIB | Displ.    | Immediate |
| Prefix  | Size    | Size    | Overr.  |         |  (可选) |(可选)|acement   |           |
| 1-2字节 | 前缀    | 前缀0x66| 前缀    | 1字节   |  1字节  |1字节| 1/2/4字节 | 1/2/4字节 |
+---------+---------+---------+---------+---------+---------------+-----------+
```

> [!important] PA2 只需要实现 Operand-Size Prefix（0x66）
> instruction prefix、address-size prefix、segment override prefix 在 PA 中不会用到，NEMU 不需要实现。**0x66 前缀出现 → 操作数 16 位；不出现 → 默认 32 位。**（`prefix.c` 中的 `operand_size()` 已实现，它置位 `ops_decoded.is_operand_size_16` 后跳过前缀重新调用 `exec(eip+1)`，最后把前缀的 1 字节加回指令长度。）

### 关键示例

```asm
1000fe:  66 c7 84 99 00 e0 ff ff 01 00    movw $0x1, -0x2000(%ecx,%ebx,4)
```

| 字节            | 含义                                                                   |
| ------------- | -------------------------------------------------------------------- |
| `66`          | Operand-size prefix → 16 位操作数                                        |
| `c7`          | opcode：MOV r/m16, imm16（/0 组指令）                                      |
| `84`          | ModR/M：`10000100` → mod=10(位移32位)，reg=000(扩展opcode /0)，R/M=100(跟SIB) |
| `99`          | SIB：`10 011 001` → SS=10(×4)，Index=011(%ebx)，Base=001(%ecx)          |
| `00 e0 ff ff` | disp32，小端序 = `-0x2000`                                               |
| `01 00`       | imm16 = `$0x1`                                                       |

内存地址计算：`addr = R[ECX] + R[EBX]×4 - 0x2000`，即一般寻址格式

$$D(R_{base},\ R_{index},\ S) = R_{base} + R_{index}\times S + D$$

> [!note] Intel 格式 vs AT&T 格式
> i386 手册用 **Intel 格式**（目的在前：`mov dest, src`），objdump 默认 **AT&T 格式**（源在前：`mov %eax,%ebx` 是 `movl %eax, %ebx`，源→目的）。**两者源/目的操作数位置相反**，混淆了会陷入难查的 bug。

## 1.2 ModR/M 与 SIB 字节

```
ModR/M 字节:  | mod(2位) | reg/opcode(3位) | R/M(3位) |
SIB 字节:     | SS(2位)  | index(3位)      | base(3位) |
```

- **mod + R/M**：共 32 种寻址方式 = 8 种寄存器寻址（mod=11 时 R/M 就是寄存器）+ 24 种存储器寻址
- **reg/opcode**：要么是寄存器编码，要么是 3 位扩展 opcode（指令组），由 opcode 决定
- **SIB**：仅当 ModR/M 的 R/M=100（即 %esp）时出现；SS 是比例系数（1,2,4,8），index 是变址寄存器（=100/%esp 表示无变址），base 是基址寄存器
- 特殊：mod=00 且 base=101(%ebp) 时无 base、位移 32 位（纯 disp 寻址）；mod=01 位移 8 位（有符号）；mod=10 位移 32 位

框架已实现（**无需改动，要会读**）：`nemu/src/cpu/decode/modrm.c` 的 `load_addr()` 和 `read_ModR_M()`，结构体 `ModR_M`/`SIB` 在 `nemu/include/cpu/decode/modrm.h`。

## 1.3 超过 256 种指令形式怎么办？——操作码扩展
一个字节的 opcode 最多 256 种形式，x86 用两种方法扩展：
1. **转义码（escape code）**：opcode 首字节 `0x0f` 表示还要再读 1 字节才能确定指令（很多 Jcc rel32、movzx/movsx、setcc 属于此类）。NEMU 中 `_2byte_opcode_table[256]` 就是 2 字节操作码表，`_2byte_esc()` 已实现。
2. **指令组（instruction group）**：读入 ModR/M 字节，把其中 reg/opcode 域当 opcode 的一部分（/digit，digit=0~7）。如 `80 /0` 是 add、`80 /5` 是 sub、`80 /7` 是 cmp。NEMU 用 `make_group()` 宏生成 `opcode_table_group1_v` 等 8 项小表。

> [!example] 操作数记号速查（i386 手册 opcode 表阅读）
> - `/r`：跟一个 ModR/M，reg 域解释为寄存器操作数
> - `/digit`：跟一个 ModR/M，reg/opcode 域解释为扩展 opcode（digit=0~7）
> - `+rb/+rw/+rd`：寄存器编号嵌在 opcode 低 3 位（如 B0+r8、B8+r32 → `0xb9` = mov $imm,%ecx）
> - `ib/iw/id`：8/16/32 位立即数
> - `r8/r16/r32`：寄存器；`m8/m16/m32`：内存；`r/m8`：寄存器**或**内存（由 mod 决定）
> - `moffs`：段内偏移。PA2 无段概念，理解为"相对物理地址 0 的偏移"（所以 `mov 0x10010c,%eax` 的地址直接就是物理地址）
> - `Clocks` 列（周期数）不用关心，NEMU 只模拟功能
> - 手册每条指令还要看 **Operation / Description / Flags Affected** 三个条目；Exceptions 不用管

## 1.4 NEMU 指令执行全流程

```mermaid
flowchart TD
    A["cpu_exec()<br/>monitor/cpu-exec.c<br/>for循环: 每轮执行一条指令"] -->|"exec(cpu.eip)"| B["exec()<br/>nemu/src/cpu/exec/exec.c"]
    B -->|"ops_decoded.opcode = instr_fetch(eip,1)"| C["取指 IF: 从内存读1字节opcode"]
    C --> D["opcode_table[opcode] 查表<br/>得到该指令的helper函数"]
    D --> E["helper函数(如 mov_i2r_v)<br/>make_helper_v: 看is_operand_size_16<br/>选择 _w 或 _l 版本"]
    E --> F["mov_i2r_l (模板实例化)<br/>make_instr_helper: idex()"]
    F --> G["idex(eip, decode_i2r_l, do_mov_l)<br/>nemu/include/cpu/helper.h"]
    G --> H["decode_i2r_l(eip+1) 译码 ID<br/>解析ModR/M/SIB/disp/imm<br/>结果存入 ops_decoded.src/dest"]
    H --> I["do_mov_l() 执行 EX<br/>OPERAND_W(op_dest, op_src->val)"]
    I --> J["return len+1 (指令总长度)"]
    J --> K["cpu.eip += instr_len<br/>指向下一条指令"]
    K --> A
```

对应代码（背下来）：
```c
// nemu/src/monitor/cpu-exec.c
int instr_len = exec(cpu.eip);
cpu.eip += instr_len;        // 执行完一条后由框架统一更新 eip

// nemu/src/cpu/exec/exec.c
make_helper(exec) {
    ops_decoded.opcode = instr_fetch(eip, 1);
    return opcode_table[ops_decoded.opcode](eip);
}

// nemu/include/cpu/helper.h —— 译码与执行的桥梁
static inline int idex(swaddr_t eip, int (*decode)(swaddr_t), void (*execute)(void)) {
    int len = decode(eip + 1);   // eip 指向 opcode，eip+1 指向操作数
    execute();
    return len + 1;              // "+1" 是 opcode 本身的长度
}
```

> [!important] eip 参数语义（相对跳转计算的关键）
> 1. helper 函数的**参数 eip 指向当前指令的 opcode 首字节**，它只是个普通参数；执行期间 `cpu.eip` 寄存器**仍指向当前指令首字节**（没被改）。
> 2. 框架在 helper 返回后统一 `cpu.eip += instr_len`。
> 3. x86 相对跳转的 rel 是**相对"下一条指令"地址**的偏移。所以 `jmp/call/jcc` 的 do_execute 里写 `cpu.eip += op_src->val`（此时 cpu.eip 还是本指令首址），框架再 +instr_len，恰好等于 `下一条指令地址 + rel` = 正确目标。`ret` 则相反：`cpu.eip = 弹出的返回地址 - 指令长度`，让框架再 +回去正好落在返回地址。

## 1.5 框架宏体系（写指令前必须懂）

### 三个关键宏
定义处：`nemu/include/cpu/helper.h` 与 `nemu/include/cpu/exec/helper.h`）
```c
#define make_helper(name) int name(swaddr_t eip)
// 所有 helper 函数：入参 eip，返回该操作涉及的代码长度

#define make_helper_v(name)
    make_helper(concat(name, _v)) { 
        return (ops_decoded.is_operand_size_16 ? concat(name, _w) : concat(name, _l))(eip); 
    }
// "v"=variant：根据 0x66 前缀选择 16 位(_w)或 32 位(_l)版本

#define make_instr_helper(type) 
    make_helper(concat5(instr, _, type, _, SUFFIX)) { 
        return idex(eip, concat4(decode_, type, _, SUFFIX), do_execute); 
    }
// 用已有的译码函数 decode_<type>_<SUFFIX> + 本指令的 do_execute 拼出 helper
```

helper 函数命名约定：**指令_形式_操作数后缀**，如 `mov_i2r_l`（立即数→寄存器，32位）、`sub_si2rm_v`（符号扩展立即数→rm）。形式记号：`i2r`立即数→寄存器、`i2rm`立即数→rm、`r2rm`寄存器→rm、`rm2r`rm→寄存器、`rm`一元操作（inc/neg等）、`si2rm`符号扩展立即数→rm、`a`与累加器（EAX/AL）相关。

### 模板实例化机制（DATA_BYTE 三连）
每条指令三个文件：`xxx.h`（声明）、`xxx.c`（实例化）、`xxx-template.h`（模板）。`xxx.c` 中：
```c
#include "cpu/exec/helper.h"

#define DATA_BYTE 1
#include "add-template.h"     // 实例化出 *_b 系列(8位)
#undef DATA_BYTE

#define DATA_BYTE 2
#include "add-template.h"     // 实例化出 *_w 系列(16位)
#undef DATA_BYTE

#define DATA_BYTE 4
#include "add-template.h"     // 实例化出 *_l 系列(32位)
#undef DATA_BYTE

make_helper_v(add_i2rm)       // v 版本重载函数
```

`template-start.h` 根据 DATA_BYTE 定义 `SUFFIX`(b/w/l)、`DATA_TYPE`(uint8/16/32_t)、`DATA_TYPE_S`(有符号) 及一批好用的宏；`template-end.h` 负责反定义：

| 宏 | 作用 |
|---|---|
| `REG(index)` | 按当前长度访问寄存器（`reg_b/w/l`），如 `REG(R_EAX)` 在 _b 里是 %al |
| `REG_NAME(index)` | 寄存器名字符串（调试输出用） |
| `MEM_R(addr)` / `MEM_W(addr,data)` | 按当前长度读写内存 |
| `OPERAND_W(op, src)` | 把 src 写进操作数 op（自动区分寄存器/内存） |
| `MSB(n)` | 取最高位 |
| `op_src` / `op_dest` / `op_src2` | 译码结果指针（`&ops_decoded.src/dest/src2`） |
| `decode_r_internal` 内部逻辑 | `op->reg = ops_decoded.opcode & 0x7`（+rb 类指令从 opcode 低 3 位取寄存器） |

> [!tip] Operand 结构体（`nemu/include/cpu/decode/operand.h`）
> ```c
> typedef struct {
>     uint32_t type;      // OP_TYPE_REG / OP_TYPE_MEM / OP_TYPE_IMM
>     size_t size;
>     union { uint32_t reg; swaddr_t addr; uint32_t imm; int32_t simm; };
>     uint32_t val;       // 操作数的值
>     char str[OP_STR_SIZE];  // 调试显示字符串
> } Operand;
> ```
> **译码函数负责填 type/reg/addr/imm 和 val；执行函数只管用 val 算、用 OPERAND_W 写回。** 这就是"同一指令不同形式执行相同、不同指令同一形式译码相同"的解耦思想（结构化程序设计）。

### 已有译码函数一览（`nemu/include/cpu/decode/decode.h`，够用，一般不用新写）

`decode_i_*`（立即数）、`decode_si_*`（**符号扩展立即数，框架里是 panic 占位，要你自己补**，只有 b/l 两种）、`decode_r_*`、`decode_rm_*`、`decode_i2r/i2rm/i2a/r2rm/rm2r/i_rm2r/si2rm/si_rm2r/rm_1/rm_cl/rm_imm` 等组合。**选模板的口诀**：看 opcode 表里这条形式有没有 ModR/M、谁在 reg 域、立即数在最后还是中间。

## 1.6 EFLAGS 标志寄存器

`nemu/include/cpu/reg.h` 中已用**位域(bit field)** 定义好（在 `CPU_state` 结构体里），PA2 只用 7 位：CF、PF、ZF、SF、IF、DF、OF。

| 标志 | 含义 | 计算公式（结果 result = 目的 op 目的，源 op 源） |
|---|---|---|
| ZF | 结果为 0 | `result == 0` |
| SF | 符号位 | `result >> 31` |
| PF | 低 8 位 1 的个数为偶 | 框架 `update_eflags_pf_zf_sf()` 已实现 |
| CF | 无符号进/借位 | 加法 `result < dest`；减法 `result > dest`（均为无符号比较） |
| OF | 有符号溢出 | 加法 `MSB(~(dest ^ src) & (dest ^ result))`（两操作数同号而结果异号）；减法 `MSB((dest ^ src) & (dest ^ result))`（两操作数异号而结果与被减数异号） |
| DF | 方向标志（字符串指令） | cld 清 0（增址）/std 置 1（减址），测试程序一般默认 0 |
| IF | 中断允许 | PA3 用 |

框架提供了 `update_eflags_pf_zf_sf(uint32_t result)`（`nemu/src/cpu/eflags.c`），一次更新 PF/ZF/SF，加减逻辑指令直接调用，再手动补 CF/OF。

**EFLAGS 初值**：i386 手册第 10 章规定复位后 `EFLAGS = 0x00000002`（bit1 恒为 1）。需要在 `restart()`（`nemu/src/monitor/monitor.c`）里初始化：

```c
void restart() {
#ifdef USE_RAMDISK
    init_ramdisk();
#endif
    load_entry();
    cpu.eip = ENTRY_START;
    cpu.eflags.val = 0x2;      // ← PA2 新增：按 i386 手册第10章初始化 EFLAGS
    init_ddr3();
}
```

> [!note] 位域写法回顾
> `uint32_t ZF : 1;` 表示 ZF 占 32 位中的 1 位。所有位域共享同一个 `uint32_t val`（union），所以既能按位读写 `cpu.eflags.ZF = 1`，也能整体赋值 `cpu.eflags.val = 0x2`。

## 1.7 过程调用与栈帧（bt 命令的理论基础）

IA-32 通过**栈**传递参数、保存返回地址、存放局部变量：

```
 caller 做准备:                      add 的栈帧:
   push 参数n..参数1(每个4字节)       高地址  ┌──────────────┐
   call add  ← esp-=4; M[esp]=返回地址;      │  入口参数n     │ ← ebp+8+4(n-1)
              eip=add首地址                  │  ...          │
callee 开始(固定两条指令):                   │  入口参数1     │ ← ebp+8
   push %ebp   ← 保存caller的ebp            │  返回地址      │ ← ebp+4
   mov  %esp,%ebp ← 建立帧指针              │  旧ebp        │ ← ebp
   sub  $N,%esp  ← 分配局部变量             │  局部变量      │ ← ebp-4, -8...
   ...                                      └──────────────┘
callee 结束:
   movl %ebp,%esp; popl %ebp   (= leave)
   ret                         ← 弹出返回地址
```

- 参数访问：被调用者用 `R[ebp]+8, +12, +16, ...`；**返回值一律放 %eax**
- 多次嵌套调用 → 栈帧通过"旧 ebp"串成**栈帧链**（本质是单链表，头指针 = 当前 %ebp，`ebp = 0` 表示到达最开始运行的函数——这正是 NEMU 运行时环境里 ebp 初值为 0 的原因）
- `_start`（`testcase/src/start.S`）第一件事就是 `movl $0,%ebp`，保持 bt 命令可用

## 1.8 nemu_trap、nemu_assert 与 int3 断点

`lib-common/trap.h`（用户程序包含它）：

```c
#define HIT_GOOD_TRAP  asm volatile(".byte 0xd6" : : "a"(0))  // eax=0
#define HIT_BAD_TRAP   asm volatile(".byte 0xd6" : : "a"(1))  // eax=1
#define nemu_assert(cond)  do { if(!(cond)) HIT_BAD_TRAP; } while(0)
static inline void set_bp(void) { asm volatile("int3"); }      // 0xcc
```

- `0xd6` 是框架私造的 **nemu_trap** 指令（标准汇编器不认识，所以只能用机器码内联汇编给出；objdump 显示 `(bad)`）。`"a"(0)` 表示先置 %eax=0 再执行。NEMU 侧 `special.c` 的 `nemu_trap()` 检查 eax：0 → `HIT GOOD TRAP`，非 0 → `HIT BAD TRAP`，然后 `nemu_state = END`。
- 为什么用户程序不能 `printf`：输出需要运行时环境支持（系统调用），PA2 还没有 → 所以用 `nemu_assert` 自动验证 + "HIT GOOD TRAP" 表示全部断言通过。
- `int3`（0xcc）是调试器专用断点指令，执行到就 `do_int3()` 打印并 STOP 回到 monitor。在源码里调 `set_bp()` 即可设断点。真实系统里普通程序用 int3 会异常终止，这是简化用法。
- 汇编版 `nemu_assert(reg, val)` 只能比较"寄存器 == 立即数"。

## 1.9 运行时环境与交叉编译（必背的约定）

| 约定 | 值 |
|---|---|
| 物理内存 | 128MB（`HW_MEM_SIZE`），全是物理地址（无分段分页） |
| 程序入口 | `0x100000`（`ENTRY_START`），`load_entry()` 把 entry 文件拷到这里 |
| %ebp 初值 | 0 |
| %esp 初值 | `0x8000000` 附近（物理内存最大值，**非法地址不能访问**，所以 start.S 用 `(128<<20)-16`） |
| 结束方式 | nemu_trap |
| 库函数 | uclibc 静态链接（`lib-common/uclibc/lib/libc.a`），memcpy/strcmp/sprintf 等不需要运行时环境的函数可用；printf 需要系统调用，PA2 不可用 |

**交叉编译**：不能用 gcc 默认选项（那会生成跑在 GNU/Linux 上的程序）。框架用 `ld` 按链接脚本 `testcase/user.ld` 链接——`. = 0x100000;` 且 `start.o` 的 .text 放最前 → **0x100000 处永远是 start.S 的代码**（设栈 → call main → HIT_GOOD_TRAP），保证用户程序总能从 0x100000 正确开始。

## 1.10 FLOAT 定点化（binary scaling）

用 32 位整数模拟实数（牺牲表数范围和精度换速度，规避 x87 浮点指令）：

```
bit:  31    30.........15 | 14............0
      sign  整数部分(15位)   小数部分(16位)
约定小数点在第15、16位之间 → A = a × 2^16 (截断小数)
例: 1.2×2^16 = 78643 = 0x13333;  -1.2 → 0xfffecccd(补码)
```

运算规则（设实数 a,b 的 FLOAT 表示为 A,B）：

| 运算 | 实现 |
|---|---|
| A + B / A − B | 直接整数加减（映射下保序，关系运算同理） |
| A × B | `(int64_t)A * B >> 16`（乘完缩小 2^16 回来） |
| A ÷ B | `(int64_t)A << 16 / B`（先放大再除） |
| F2int(a) | `a >> 16` |
| int2F(a) | `a << 16` |
| F_mul_int / F_div_int | 直接 `a*b` / `a/b`（乘除整数不改变缩放因子，**不用**先 int2F） |

### f2F：IEEE 754 float 位模式 → FLOAT（不许用浮点指令！）

float 的位表示：1 位符号 + 8 位阶码（偏置 127）+ 23 位尾数（规格化数隐含最高位 1）。值 = (−1)^s × 1.f × 2^(e−127)。**不能直接对 a 做算术**（会生成 x87 指令），要用 union/memcpy 拿位模式，再用整数移位：

```c
FLOAT f2F(float a) {
    union { float f; uint32_t u; } p;
    p.f = a;                      // 位模式拷贝，不做任何浮点运算
    uint32_t bits = p.u;
    uint32_t sign = bits >> 31;
    uint32_t exp  = (bits >> 23) & 0xff;
    uint32_t frac = bits & 0x7fffff;
    uint32_t m;
    int shift;
    if (exp != 0) {               // 规格化数: 补隐含的1, m = 1.frac × 2^23
        m = frac | 0x800000;
        shift = (int)exp - 127 - 23 + 16;   // 目标缩放 a×2^16
    } else {                      // 非规格化数(含0): 无隐含1, 指数按1-127算
        m = frac;
        shift = -126 - 23 + 16;
    }
    uint32_t val = (shift >= 0) ? (m << shift) : (m >> -shift);
    return sign ? -(int)val : (int)val;
}
```

### F_div_F：必须用内联汇编 `idiv`（否则踩 libgcc 的坑）

gcc -m32 下对 64 位被除数做除法会生成对 `__divdi3` 的**函数调用**（libgcc 库，NEMU 里没有）→ 链接错误或运行错误。解决：拆成 64/32 位，用 x86 的 `idiv`（EDX:EAX ÷ r/m → 商在 EAX 余数在 EDX）：

```c
FLOAT F_div_F(FLOAT a, FLOAT b) {
    int64_t dividend = (int64_t)a << 16;    // 64位被除数
    int32_t q, r;
    asm volatile("idivl %2"
                 : "=a"(q), "=d"(r)
                 : "r"(b), "a"((int32_t)dividend), "d"((int32_t)(dividend >> 32)));
    return q;                                // idiv 向零截断, 正好符合约定
}
```

> [!warning] 编译检查
> FLOAT.c 用 `-O2` 编译。写完后可以 `objdump -d obj/lib-common/FLOAT/FLOAT.o` 确认生成的指令都在你实现的范围内（不该出现 `fld/fmul/fdiv` 等 x87 指令）。

## 1.11 ELF 文件格式

### 两种视角

- **section 视角（面向链接）**：`.text/.rodata/.data/.bss/.symtab/.strtab/.rel.*` 等 + 节头表（Section Header Table）
- **segment 视角（面向执行/加载）**：程序头表（Program Header Table）管理，一个 segment 由 0 个或多个 section 组成；**加载时只关心 Type=PT_LOAD 的 segment**（符号表、调试信息不用加载）

### 三个关键结构体（`man 5 elf` / `elf.h`）

```c
typedef struct {              // ELF头, 共52字节, 在文件开头
    unsigned char e_ident[16]; // 魔数: 7f 45 4c 46 = \x7f"ELF"
    Elf32_Half  e_type;        // ET_EXEC=2 可执行文件
    Elf32_Half  e_machine;    // EM_386=3
    Elf32_Word  e_version;
    Elf32_Addr  e_entry;      // ★ 入口地址(虚拟地址)
    Elf32_Off   e_phoff;      // ★ 程序头表在文件中的偏移(通常52)
    Elf32_Off   e_shoff;      // 节头表偏移
    ...
    Elf32_Half  e_phentsize;  // 程序头表每项大小(32)
    Elf32_Half  e_phnum;      // ★ 程序头表项数
    ...
} Elf32_Ehdr;

typedef struct {              // 程序头(描述一个segment), 共32字节
    Elf32_Word p_type;        // ★ PT_LOAD=1 才需要加载
    Elf32_Off  p_offset;      // ★ 本段在文件中的偏移
    Elf32_Addr p_vaddr;       // ★ 本段加载到内存的地址
    Elf32_Addr p_paddr;       // 物理地址(PA2中与vaddr等价)
    Elf32_Word p_filesz;      // ★ 本段在文件中的大小
    Elf32_Word p_memsz;       // ★ 本段在内存中的大小
    Elf32_Word p_flags;       // R/W/X
    Elf32_Word p_align;
} Elf32_Phdr;

typedef struct {              // 符号表表项(调试器用)
    Elf32_Word st_name;       // 符号名在字符串表(.strtab)中的偏移
    Elf32_Addr st_value;      // 符号地址(可执行文件中=虚拟地址)
    Elf32_Word st_size;       // 符号大小(字节), 函数=代码长度
    unsigned char st_info;    // 低4位=类型STT_OBJECT/STT_FUNC, 高4位=绑定STB_LOCAL/GLOBAL
    unsigned char st_other;
    Elf32_Half st_shndx;
} Elf32_Sym;                  // 16字节/项
```

- **字符串表 .strtab**：所有符号名拼接成的大字符串，符号表里只存偏移量（`"add.c\0add\0main\0ans\0test_data\0"`）
- **什么才算符号**：有地址的实体——全局变量、静态变量、函数。**宏（预处理时消失）、局部变量、形参都不是符号**（它们在栈上，靠 ebp+偏移访问）
- **FileSiz vs MemSiz**：FileSiz 是文件里占的空间，MemSiz 是内存里占的空间；`MemSiz ≥ FileSiz`，多出来的部分是 **.bss**（未初始化数据在文件中不占空间，加载时清零）

## 1.12 loader（程序加载）原理

加载 = 把可执行文件中的代码和数据放到正确的内存位置，然后跳到入口。三个问题三个答案：

1. **可执行文件在哪？** ramdisk：NEMU 启动时 `init_ramdisk()` 把用户程序 ELF 拷到模拟内存地址 0 处，访问位置 0 就是文件第一个字节
2. **代码数据在哪/有多少？** 程序头表每个 PT_LOAD 表项的 p_offset / p_filesz / p_vaddr / p_memsz
3. **加载到哪？** p_vaddr（PA2 无虚拟地址，直接当物理地址用）

### NEMU 的启动内存布局变化（与真实计算机的差别）

```mermaid
flowchart LR
    subgraph step1["① NEMU初始化"]
        A1["ramdisk(ELF)@0x0"] --- A2["kernel@0x100000<br/>(monitor的load_entry直接拷入,<br/>真实机器是BIOS→MBR→...→kernel)"]
    end
    subgraph step2["② kernel执行"]
        B1["start.S设栈→init()<br/>→init_cond()→loader()"]
    end
    subgraph step3["③ loader完成"]
        C1["ramdisk(ELF)@0x0"] --- C2["kernel@0x100000"] --- C3["用户程序@0x800000附近<br/>跳转到e_entry执行"]
    end
    step1 --> step2 --> step3
```

kernel 工作流程（`kernel/src/main.c`）：`start.S` 设堆栈 → `init()`（宏未定义时直接跳）→ `init_cond()` → `Log()`（printk 此时是空操作，NEMU 还不支持输出）→ `loader()` 返回入口 → `((void(*)(void))eip)()` 跳转执行。

## 1.13 常用 opcode 速查表（写表/查错都靠它）

| opcode | 指令形式 | opcode | 指令形式 |
|---|---|---|---|
| 0x00-0x05 | ADD r/m8→...（r2rm/rm2r/i2a，b/v） | 0x80 组1(b,imm8) | /0 add /1 or /2 adc /3 sbb /4 and /5 sub /6 xor /7 cmp |
| 0x08-0x0d | OR 同上 | 0x81 组1(v,imm32) | 同上 8 种 |
| 0x10-0x15 | ADC 同上 | 0x83 组1(v,imm8符号扩展) | 同上 8 种 |
| 0x18-0x1d | SBB 同上 | 0x84/0x85 | TEST r/m8, r8 / r/m32, r32 |
| 0x20-0x25 | AND 同上 | 0x88-0x8b | MOV r2rm/rm2r（b/v） |
| 0x28-0x2d | SUB 同上 | 0x8d | LEA r32, m |
| 0x30-0x35 | XOR 同上 | 0x90 | NOP（=xchg %eax,%eax） |
| 0x38-0x3d | CMP 同上（只置标志不写回） | 0x98/0x99 | CWTL(cbw/cwde) / CLTD(cwd/cdq) |
| 0x40+r | INC r32 | 0xa0-0xa3 | MOV moffs↔AL/eAX（无ModR/M） |
| 0x48+r | DEC r32 | 0xa4/0xa5 | MOVS b/v（esi→edi） |
| 0x50+r | PUSH r32 | 0xaa/0xab | STOS b/v（eax→edi） |
| 0x58+r | POP r32 | 0xac/0xad | LODS b/v（esi→eax） |
| 0x68 | PUSH imm32 | 0xae/0xaf | SCAS b/v（cmp eax, edi指向的内存） |
| 0x69/0x6b | IMUL r, r/m, imm32/imm8 | 0xb0+r | MOV r8, imm8 |
| 0x6a | PUSH imm8（符号扩展） | 0xb8+r | MOV r32, imm32 |
| 0x70-0x7f | Jcc rel8 | 0xc2/0xc3 | RET imm16 / RET |
| 0x0f 0x80-0x8f | Jcc rel32 | 0xc6/0xc7 | MOV r/m, imm（/0） |
| 0x0f 0x90-0x9f | SETcc r/m8 | 0xc9 | LEAVE |
| 0x0f 0xaf | IMUL r32, r/m32 | 0xcc | INT3（断点） |
| 0x0f 0xb6/0xbe | MOVZX/MOVSX r32, r/m8 | 0xd6 | NEMU_TRAP（私造） |
| 0x0f 0xb7/0xbf | MOVZX/MOVSX r32, r/m16 | 0xe8/0xe9/0xeb | CALL rel32 / JMP rel32 / JMP rel8 |
| 0xf7 组3(v) | /2 not /3 neg /4 mul /5 imul /6 div /7 idiv | 0xf2/0xf3 | REPNE / REP |
| 0xff 组5 | /0 inc /1 dec /2 call /4 jmp /6 push | 0xf4 | HLT |

---

# 2 必做任务1：运行用户程序 mov-c（阶段1）

## 2.1 目标

`make run` 跑通 `obj/testcase/mov-c`，看到 **HIT GOOD TRAP**。（✅ 本仓库已通过。）

框架 Makefile 里 `USERPROG := obj/testcase/mov-c` 已是默认值（若你改过请改回来）。**动手前**运行会报：

```
invalid opcode(eip = 0x0010000a): e8 06 00 00 00 ...
```

因为还没实现 `0xe8`（call）。

## 2.2 需要实现的指令（从 obj/testcase/mov-c.txt 反汇编得出）

| opcode | 指令 | 在 mov-c 中的形式 |
|---|---|---|
| `0xe8` | **CALL rel32** | `e8 06 00 00 00` call main |
| `0x50+r` | **PUSH r32** | `55` push %ebp |
| `0x58+r` | **POP r32** | `5d` pop %ebp |
| `0xc3` | **RET** | ret |
| `0x85` | **TEST r/m32,r32** | `85 c0` test %eax,%eax |
| `0x74` | **JE rel8** | `74 06` |
| `0x83 /7` | **CMP imm8（符号扩展）→ r/m32** | `83 f8 01` cmp $0x1,%eax |

> [!note] 连带要补的两处
> 1. `0x83` 组的 cmp 需要**符号扩展立即数译码** → 必须先补 `decode-template.h` 里的 `decode_si`（框架 panic 占位）。
> 2. test/je 依赖 ZF → 必须先在 `restart()` 里初始化 EFLAGS（见 1.6 节）。

## 2.3 改哪些文件、怎么改

### ① `nemu/src/monitor/monitor.c` — EFLAGS 初值

在 `restart()` 的 `cpu.eip = ENTRY_START;` 后加 `cpu.eflags.val = 0x2;`

### ② `nemu/src/cpu/decode/decode-template.h` — 补 decode_si（把 panic 段替换掉）

```c
#if DATA_BYTE == 1 || DATA_BYTE == 4
/* sign immediate */
make_helper(concat(decode_si_, SUFFIX)) {
    op_src->type = OP_TYPE_IMM;
    op_src->simm = (DATA_TYPE_S)instr_fetch(eip, DATA_BYTE);  // 强转有符号类型完成符号扩展
    op_src->val = op_src->simm;
#ifdef DEBUG
    snprintf(op_src->str, OP_STR_SIZE, "$0x%x", op_src->val);
#endif
    return DATA_BYTE;
}
#endif
```

原理：`instr_fetch` 读到的是 1/4 字节无符号数，强转成 `int8_t/int32_t` 后赋给 `int32_t simm` 即完成符号扩展（0xff → -1 → 0xffffffff）。声明 `decode.h` 里已有，不用加。

### ③ 新建 `nemu/src/cpu/exec/control/call.h / call.c / call-template.h`

```c
// ---- call.h ----
#ifndef __CALL_H__
#define __CALL_H__
make_helper(call_si_l);
#endif

// ---- call-template.h ----
#include "cpu/exec/template-start.h"
#define instr call
static void do_execute() {
    reg_l(R_ESP) -= 4;
    swaddr_write(reg_l(R_ESP), 4, cpu.eip + DATA_BYTE + 1);  // 返回地址=下一条指令
    cpu.eip += op_src->val;   // rel相对偏移; 框架随后+instr_len正好到目标
    print_asm_template1();
}
make_instr_helper(si)
#include "cpu/exec/template-end.h"

// ---- call.c ----（只实例化32位, mov-c只需 rel32 形式）
#include "cpu/exec/helper.h"
#define DATA_BYTE 4
#include "call-template.h"
#undef DATA_BYTE
```

`DATA_BYTE+1 = 5` 即 call rel32 指令总长；返回地址压的是"call 的下一条指令"地址。

### ④ 新建 `nemu/src/cpu/exec/data-mov/push.h / push.c / push-template.h`

```c
// ---- push.h ----
make_helper(push_r_v);
make_helper(push_si_b);
make_helper(push_i_v);
make_helper(push_rm_v);   // 0xff /6, 测试用例大量使用, 建议一起实现

// ---- push-template.h ----（r形式没法用模板译码, 直接手写3个helper放push.c更简单;
//      这里给出可直接放进 push.c 的实现, 不需要模板文件）

// ---- push.c ----
#include "cpu/exec/helper.h"

make_helper(push_r_v) {                       // 0x50+r: 寄存器编号在opcode低3位
    int reg = ops_decoded.opcode & 0x7;
    uint32_t val = reg_l(reg);                // 先取值! 处理 push %esp 的边界情况
    reg_l(R_ESP) -= 4;
    swaddr_write(reg_l(R_ESP), 4, val);
    print_asm("pushl %%%s", regsl[reg]);
    return 1;
}

make_helper(push_si_b) {                      // 0x6a: push imm8, 符号扩展后仍压4字节
    uint32_t imm = (int8_t)instr_fetch(eip + 1, 1);
    reg_l(R_ESP) -= 4;
    swaddr_write(reg_l(R_ESP), 4, imm);
    return 2;
}

make_helper(push_i_v) {                       // 0x68: push imm32
    uint32_t imm = instr_fetch(eip + 1, 4);
    reg_l(R_ESP) -= 4;
    swaddr_write(reg_l(R_ESP), 4, imm);
    return 5;
}

make_helper(push_rm_v) {                      // 0xff /6: push r/m32
    int len = decode_rm_l(eip + 1);
    uint32_t val = op_src->val;
    reg_l(R_ESP) -= 4;
    swaddr_write(reg_l(R_ESP), 4, val);
    return len + 1;
}
```

### ⑤ 新建 `nemu/src/cpu/exec/data-mov/pop.h / pop.c`

```c
// ---- pop.h ----
make_helper(pop_r_v);

// ---- pop.c ----
#include "cpu/exec/helper.h"

make_helper(pop_r_v) {                        // 0x58+r
    int reg = ops_decoded.opcode & 0x7;
    uint32_t val = swaddr_read(reg_l(R_ESP), 4);
    reg_l(R_ESP) += 4;
    if (reg != R_ESP) { reg_l(reg) = val; }   // pop %esp: 写入弹出的值本身
    print_asm("popl %%%s", regsl[reg]);
    return 1;
}
```

### ⑥ 新建 `nemu/src/cpu/exec/control/ret.h / ret.c`

```c
// ---- ret.h ----
make_helper(ret);
make_helper(ret_i_w);      // 0xc2 ret imm16, 个别测试用例用到

// ---- ret.c ----
#include "cpu/exec/helper.h"

make_helper(ret) {
    cpu.eip = swaddr_read(reg_l(R_ESP), 4) - 1;  // 框架还会+1(指令长度), 提前减掉
    reg_l(R_ESP) += 4;
    print_asm("ret");
    return 1;
}

make_helper(ret_i_w) {
    uint32_t imm = instr_fetch(eip + 1, 2);
    cpu.eip = swaddr_read(reg_l(R_ESP), 4) - 3;
    reg_l(R_ESP) += 4 + imm;                     // 多弹掉imm16字节(调用者清栈)
    return 3;
}
```

### ⑦ 新建 `nemu/src/cpu/exec/control/leave.h / leave.c`（mov-c 没用到，但马上就会用到）

```c
make_helper(leave) {
    reg_l(R_ESP) = reg_l(R_EBP);
    reg_l(R_EBP) = swaddr_read(reg_l(R_ESP), 4);
    reg_l(R_ESP) += 4;
    print_asm("leave");
    return 1;
}
```

### ⑧ 新建 `nemu/src/cpu/exec/logic/test.h / test.c / test-template.h`

```c
// ---- test-template.h ----
#include "cpu/exec/template-start.h"
#define instr test
static void do_execute() {
    DATA_TYPE result = op_dest->val & op_src->val;   // 只算不写!
    update_eflags_pf_zf_sf((DATA_TYPE_S)result);
    cpu.eflags.CF = cpu.eflags.OF = 0;               // test恒清CF/OF
    print_asm_template2();
}
make_instr_helper(rm2r)
#include "cpu/exec/template-end.h"

// ---- test.c ----
#include "cpu/exec/helper.h"
#define DATA_BYTE 1
#include "test-template.h"
#undef DATA_BYTE
#define DATA_BYTE 4
#include "test-template.h"
#undef DATA_BYTE

// ---- test.h ----
make_helper(test_rm2r_b);
make_helper(test_rm2r_v);
```

### ⑨ 新建 `nemu/src/cpu/exec/arith/cmp.h / cmp.c / cmp-template.h`

```c
// ---- cmp-template.h ----
#include "cpu/exec/template-start.h"
#define instr cmp
static void do_execute() {
    DATA_TYPE result = op_dest->val - op_src->val;   // 目的 - 源! 只算不写!
    update_eflags_pf_zf_sf((DATA_TYPE_S)result);
    cpu.eflags.CF = result > op_dest->val;           // 借位(与框架sub一致)
    cpu.eflags.OF = MSB((op_dest->val ^ op_src->val) & (op_dest->val ^ result));
    print_asm_template2();
}
make_instr_helper(i2rm)
#if DATA_BYTE == 2 || DATA_BYTE == 4
make_instr_helper(si2rm)
#endif
make_instr_helper(r2rm)
make_instr_helper(rm2r)
make_instr_helper(i2a)
#include "cpu/exec/template-end.h"

// ---- cmp.c ----  (照抄 sub.c 的实例化结构: DATA_BYTE 1/2/4 + make_helper_v 一排)
// ---- cmp.h  ----  声明 cmp_i2rm_v, cmp_si2rm_v, cmp_r2rm_v, cmp_rm2r_v, cmp_i2a_v, 以及b版
```

### ⑩ 新建 `nemu/src/cpu/exec/control/jcc.h / jcc.c`（条件跳转）

```c
// ---- jcc.h ---- 声明所有 je_b/je_l 等, 或只声明用到的
make_helper(je_b); make_helper(jne_b); make_helper(jle_b); /* ... */

// ---- jcc.c ---- 用宏批量生成, 一个条件两行搞定
#include "cpu/exec/helper.h"

#define MAKE_JCC(name, cond) \
    static void concat(do_j_, name)() { \
        if (cond) { cpu.eip += op_src->val; } \
        print_asm(str(name) " %x", cpu.eip + DATA_BYTE + 1); \
    } \
    make_helper(concat(name, _b)) { return idex(eip, decode_si_b, concat(do_j_, name)); } \
    make_helper(concat(name, _l)) { return idex(eip, decode_si_l, concat(do_j_, name)); }

MAKE_JCC(je,  cpu.eflags.ZF)
MAKE_JCC(jne, !cpu.eflags.ZF)
MAKE_JCC(jb,  cpu.eflags.CF)
MAKE_JCC(jae, !cpu.eflags.CF)
MAKE_JCC(jbe, cpu.eflags.CF || cpu.eflags.ZF)
MAKE_JCC(ja,  !cpu.eflags.CF && !cpu.eflags.ZF)
MAKE_JCC(js,  cpu.eflags.SF)
MAKE_JCC(jns, !cpu.eflags.SF)
MAKE_JCC(jl,  cpu.eflags.SF != cpu.eflags.OF)
MAKE_JCC(jge, cpu.eflags.SF == cpu.eflags.OF)
MAKE_JCC(jle, cpu.eflags.ZF || (cpu.eflags.SF != cpu.eflags.OF))
MAKE_JCC(jg,  !cpu.eflags.ZF && (cpu.eflags.SF == cpu.eflags.OF))
```

条件码口诀：**e**qual(ZF)、**b**elow(CF)、**l**ess(SF≠OF，有符号)；带 n 是取反；jbe=CF或ZF、jle=ZF或SF≠OF。

### ⑪ 注册 helper —— `nemu/src/cpu/exec/all-instr.h` 加头文件引用

```c
#include "data-mov/push.h"
#include "data-mov/pop.h"
#include "control/call.h"
#include "control/ret.h"
#include "control/leave.h"
#include "control/jcc.h"
#include "logic/test.h"
#include "arith/cmp.h"
```

### ⑫ 填 `nemu/src/cpu/exec/exec.c` 的 opcode_table（只列本任务相关）

```c
/* 0x50 */ push_r_v, push_r_v, push_r_v, push_r_v,
/* 0x54 */ push_r_v, push_r_v, push_r_v, push_r_v,
/* 0x58 */ pop_r_v,  pop_r_v,  pop_r_v,  pop_r_v,
/* 0x5c */ pop_r_v,  pop_r_v,  pop_r_v,  pop_r_v,
/* 0x74 */ je_b,     /* je rel8 */
/* 0x85 */ test_rm2r_v,   /* 0x84 槽留给 test_rm2r_b */
/* 0xc3 */ ret,
/* 0xe8 */ call_si_l,     /* 原来的 inv 换掉 */
```

`group1_sx_v`（0x83）表的 /7 槽填 `cmp_si2rm_v`：

```c
make_group(group1_sx_v,
    inv, or_si2rm_v, inv, inv,
    and_si2rm_v, sub_si2rm_v, inv, cmp_si2rm_v)   // /7: inv → cmp_si2rm_v
```

## 2.4 验收

```bash
make run
# (nemu) 出现提示符后输入 c
# 看到: nemu: HIT GOOD TRAP at eip = ...   → 阶段1完成, git commit!
```

---

# 3 必做任务2：实现更多指令（阶段2，占50%，工作量最大）

## 3.1 目标指令清单（指导书原文，带下划线的必须实现）

- **Data Move**: mov ✓ xchg ✓ movsx movzx cwtl/cltd ✓ push pop leave
- **Binary Arithmetic**: add cmp adc ✓ sub ✓ sbb ✓ inc ✓ dec ✓ neg ✓ mul imul ✓ div idiv ✓
- **Logical**: not ✓ and ✓ or ✓ xor ✓ sal(shl) shr sar setcc test
- **Control Transfer**: jmp ✓ call ret jcc
- **String**: movs ✓ stos ✓ scas ✓ rep ✓ lods
- **Misc**: lea ✓ nop ✓

框架已经**实现**但**没填表**的：adc/sbb/sub/neg/mul/imul/div/idiv/inc/dec 的 b 版本、各种组合形式——所以本阶段的工作是**①新建清单里缺失的指令族文件 ②补完 `decode_si` ③把 `opcode_table` / 指令组表 / 2 字节表里的几百个 `inv` 槽位填对**。本仓库三件事都已完成，实际落地情况见 [3.2](#32-实际新建改写的文件) 与 [3.3](#33-opcode_table-填写总清单)。

## 3.2 实际新建/改写的文件

每个指令族一套三件套（`<name>-template.h` 放模板、`<name>.c` 按 DATA_BYTE 展开、`<name>.h` 声明），放在对应子目录，Makefile 会自动 `find` 到 `.c`。注意 `template-end.h` 不会 `#undef instr`，所以**一个 `.c` 里只能 include 一个模板**（否则 `instr` 重定义触发 `-Werror`）。

| 目录 | 文件 | 覆盖指令 |
|---|---|---|
| `nemu/src/cpu/exec/arith/` | add、adc、sub、sbb、cmp 三件套（新建）；inc、dec、neg、mul、imul、div、idiv（改写） | 8 个 ALU 运算 + 乘除 |
| `nemu/src/cpu/exec/logic/` | and、or、xor、not、test、shl、shr、sar、shld、shrd 三件套；setcc.c/.h | 位运算、移位、`setcc` |
| `nemu/src/cpu/exec/control/` | jmp 三件套、jcc.c/.h、call.c/.h、ret.c/.h、leave.c/.h | 全部控制转移 |
| `nemu/src/cpu/exec/data-mov/` | push.c/.h、pop.c/.h（新建）；mov、xchg、movext、cltd（保留/改写） | 数据搬运 |
| `nemu/src/cpu/exec/string/` | movs、stos、scas、lods、cmps 三件套 + rep.c/.h | 串操作 |
| `nemu/src/cpu/exec/misc/` | misc.c/.h | lea、nop、nop_2b、int3、clc/stc/cli/sti/cld/std |
| `nemu/src/cpu/exec/` | exec.c（两张 opcode 表 + 指令组）、all-instr.h | 总表 |
| `nemu/src/cpu/` | eflags.c + `nemu/include/cpu/eflags.h` | 抽出 `check_cc()`、`cc_name[]` 供 jcc/setcc 共用 |

### 复用 `make_helper_v` 的命名规则

`make_helper_v(NAME)` 会生成 `NAME_v`，按 `ops_decoded.is_operand_size_16` 转发到 `NAME_w` / `NAME_l`。所以一个模板里要写 `make_instr_helper(r2rm)` 这类语句，并在 `.c` 里对 `DATA_BYTE` 1/2/4 各展开一遍，才能同时得到 `NAME_b`（不用 `_v`）、`NAME_w`、`NAME_l` 三份。

### 条件码只写一次

`jcc`（0x7x 与 0x0f 0x8x）、`setcc`（0x0f 0x9x）的条件码都是「opcode 的低 4 位」，所以各只需**一个**分派 helper，条件判断统一走 `check_cc(cc)`：

```c
/* nemu/src/cpu/eflags.c */
int check_cc(int cc) {
    switch(cc) {
        case 0x0: return cpu.eflags.OF;                       /* o  */
        case 0x4: return cpu.eflags.ZF;                       /* e  */
        case 0x7: return !cpu.eflags.CF && !cpu.eflags.ZF;    /* a  */
        case 0xc: return cpu.eflags.SF != cpu.eflags.OF;      /* l  */
        /* ... 共 16 个，见 i386 手册表 17-2 ... */
    }
    return 0;
}

/* nemu/src/cpu/exec/control/jcc.c —— 一个 helper 服务全部 16 种条件 */
make_helper(jcc_b) {
    int len = decode_si_b(eip + 1);
    int cc = ops_decoded.opcode & 0xf;
    if(check_cc(cc)) { cpu.eip += op_src->val; }
    print_asm("j%s %x", cc_name[cc], cpu.eip + len + 1);
    return len + 1;
}
```

### setcc 参考（`logic/setcc.c`，0x0f 0x90+条件）

```c
make_helper(setne_v) {                 // 目标操作数是rm8, 译码结果在op_src
    int len = decode_rm_b(eip + 1);
    write_operand_b(op_src, !cpu.eflags.ZF ? 1 : 0);
    return len + 1;                    // +1 是第二个opcode字节(0x0f后那个)
}
```

注意：2 字节指令的 helper 收到的 eip 指向**第二个 opcode 字节**（`_2byte_esc` 已 ++），所以 ModR/M 在 `eip+1`。

### lods 参考（`string/lods-template.h`）

```c
#define instr lods
make_helper(concat(lods_, SUFFIX)) {
    REG(R_EAX) = MEM_R(cpu.esi);       // 忽略段寄存器: DS:[esi] → [esi]
    cpu.esi += (cpu.eflags.DF ? -DATA_BYTE : DATA_BYTE);
    print_asm_template1();
    return 1;
}
```

（movs/stos/scas 框架已写好，照着它们的 DF 处理方式即可。）

## 3.3 opcode_table 填写总清单

> [!note] 最终实现状态
> 下表的 ★/☆ 分级是**先用反汇编统计出优先级**、再动手填表时的依据，仍然适合作为推进顺序参考。本仓库最终的实现**不区分 ★/☆**：指导书要求的所有指令族（含 `setcc`、`lods`、`leave`、`push/pop r/m`、`call *r/m`）以及测试用例实际用到的全部形式都已填入，其余少数槽位（`pusha/popa`、`enter`、`iret`、`x87`、`in/out`、`cmovcc` 等 PA2 明确不要求的）保持 `inv`。

> [!tip] 分级说明（基于对全部测试用例反汇编的 opcode 频率统计）
> - ★ 必填：测试用例中实际出现，不填跑不过
> - ☆ 建议填：个别用例或 -O2 编译的 integral/quadratic-eq 可能用到
> - 其余 `inv` 槽位：PA2 测试覆盖不到，可不填（遇到 invalid opcode 再回来补）

**主表 opcode_table[256]：**

| 槽位 | 填入 | 级别 |
|---|---|---|
| 0x00,01,02,03 | add_r2rm_b, add_r2rm_v, add_rm2r_b, add_rm2r_v | ★ (0x01 用了 65 次) |
| 0x04,05 | add_i2a_b, add_i2a_v | ★ (0x05 用了 31 次) |
| 0x0a,0b | or_rm2r_b, or_rm2r_v | ☆ (0x0a 1次) |
| 0x0d | or_i2a_v | ☆ |
| 0x10,12,13 | adc_r2rm_b, adc_rm2r_b, adc_rm2r_v | ☆ (0x11 1次已填) |
| 0x14,15 | adc_i2a_b, adc_i2a_v | ☆ |
| 0x18,1a,1b | sbb_r2rm_b, sbb_rm2r_b, sbb_rm2r_v | ☆ (0x1b 1次) |
| 0x1c,1d | sbb_i2a_b, sbb_i2a_v | ☆ |
| 0x20,22,23 | and_r2rm_b, and_rm2r_b, and_rm2r_v | ☆ (0x21/0x22 各1次) |
| 0x24,25 | and_i2a_b, and_i2a_v | ☆ |
| 0x28,2a | sub_r2rm_b, sub_rm2r_b | ☆ (0x29/0x2b 已填) |
| 0x2c,2d | sub_i2a_b, sub_i2a_v | ☆ |
| 0x30,32,33 | xor_r2rm_b, xor_rm2r_b, xor_rm2r_v | ☆ (0x31 6次已填) |
| 0x34,35 | xor_i2a_b, xor_i2a_v | ☆ |
| 0x38,39,3a,3b | cmp_r2rm_b, cmp_r2rm_v, cmp_rm2r_b, cmp_rm2r_v | ★ (0x39 31次/0x3b 14次) |
| 0x3c,3d | cmp_i2a_b, cmp_i2a_v | ★ (0x3c 8次) |
| 0x44 | inc_r_v | ☆ 补洞（0x40-47 都是 inc） |
| 0x4c | dec_r_v | ☆ 补洞（0x48-4f 都是 dec） |
| 0x50-0x57 | push_r_v ×8 | ★ |
| 0x58-0x5f | pop_r_v ×8 | ★ |
| 0x68 | push_i_v | ☆ |
| 0x6a | push_si_b | ★ (45 次，压参数全靠它) |
| 0x70-0x7f | jo_b,jno_b,jb_b,jae_b,je_b,jne_b,jbe_b,ja_b,js_b,jns_b,jp_b,jnp_b,jl_b,jge_b,jle_b,jg_b | ★ (74/75/76/7c/7d/7e 都高频；jp/jnp 可暂 inv) |
| 0x86,0x87 | xchg_r2rm_b, xchg_r2rm_v | ☆ |
| 0x8f | (pop rm) | 可不填 |
| 0xa6,0xa7 | (cmps) | 可不填 |
| 0xac,0xad | lods_b, lods_v | ★ 指导书要求 |
| 0xaf | scas_v | ★ scas 已实现，只是没填表 |
| 0xc0 组2_i_b | /4 shl_rm_imm_b /5 shr_rm_imm_b /7 sar_rm_imm_b | ☆ (0xc0 3次) |
| 0xc2 | ret_i_w | ☆ (1次) |
| 0xc3 | ret | ★ |
| 0xc9 | leave | ★ (34 次) |
| 0xd1 组 | /7 sar_rm_1_v 已填 | — |
| 0xd3 组 | /5 shr_rm_cl_v /7 sar_rm_cl_v | ☆ |
| 0xe8 | call_si_l | ★ |
| 0xf6 组3_b | /0 test_i_b /2 not_b /3 neg_b /4 mul_b /6 div_b /7 idiv_b | ☆ |
| 0xff 组5 | /2 call_rm_v /6 push_rm_v | ★ (push r/m32 用了 39 次, call *reg 3次) |

**指令组表（exec.c 开头的 make_group）：**

| 组 | 填入 | 级别 |
|---|---|---|
| group1_b (0x80) | /0 add_i2rm_b /2 adc_i2rm_b /3 sbb_i2rm_b /5 sub_i2rm_b /6 xor_i2rm_b **/7 cmp_i2rm_b** | ★ /7 (3次)，其余☆ |
| group1_v (0x81) | /0 add_i2rm_v /2 adc_i2rm_v /3 sbb_i2rm_v /6 xor_i2rm_v **/7 cmp_i2rm_v** | ★ /0 (31次) /7 (13次) |
| group1_sx_v (0x83) | **/0 add_si2rm_v** /2 adc_si2rm_v /3 sbb_si2rm_v /6 xor_si2rm_v **/7 cmp_si2rm_v** | ★ /0 (163次!) /7 (89次) |
| group3_v (0xf7) | 全部已填 | — |
| group5 (0xff) | /2 call_rm_v /6 push_rm_v | ★ |

> [!warning] 0x83 /0 不是"组1_v"那样的立即数
> 0x83 的立即数是 **8 位符号扩展**（decode_si2rm/si_rm2r 系列译码，走 `decode_si_b` 读 1 字节）。所以 0x83 组填的是 `add_si2rm_v` 这类名字，而 add.c 里 si2rm 形式的实例化要套在 `#if DATA_BYTE == 2 || DATA_BYTE == 4` 里（decode-template.h 只为 w/l 实例化了 si2rm 译码）。

**2 字节表 _2byte_opcode_table：**

| 槽位 | 填入 | 级别 |
|---|---|---|
| 0x0f 80-8f | jo_l, jno_l, ..., jle_l, jg_l（jcc 的 _l 版本） | ☆ (0f8e/0f86/0f8c 出现) |
| 0x0f 90-9f | seto_v, ..., setne_v, ... | ☆ (0f95 setne 1次) |
| 0x0f b7 | movzw_l | ☆ |
| 0x0f af/b6/be/bf | 已填（imul_rm2r_v / movzb_v / movsb_v / movsw_l） | — |

## 3.4 各类指令实现要点（容易错的地方）

### EFLAGS 更新

| 指令 | CF | OF | 其他 |
|---|---|---|---|
| add/adc | `result < op_dest->val` | `MSB(~(d^s) & (d^result))` | adc 结果多加 `cpu.eflags.CF` |
| sub/sbb/cmp | `result > op_dest->val` | `MSB((d^s) & (d^result))` | cmp **不写回**；sbb 结果多减 CF |
| inc/dec | **不变！** | inc: `result==0x80000000`；dec: `result==0x7fffffff` | ZF/SF/PF 更新（框架已写好 inc/dec） |
| neg | `result != 0`（0 减 0 无借位） | `MSB(result) && (result != 0x80000000)` | 等价于 0 - d |
| and/or/xor/test | 0 | 0 | ZF/SF/PF 更新 |
| shl/shr/sar | 最后被移出去的那一位 | 框架未实现（测试不检查） | 移位量 = src & 0x1f；框架 ZF/SF/PF 已写 |

### mul / imul / div / idiv（框架 do_execute 已写好，重点是"理解+填表"）

- **mul r/m**：无符号。`EDX:EAX = EAX × r/m`（l 形式）；b 形式 `AX = AL × r/m8`
- **imul**：三种形式——单操作数（rm → EDX:EAX 符号扩展）、双操作数 `imul_rm2r`（0x0f af）、三操作数 `imul_i_rm2r_v`(0x69)/`imul_si_rm2r_v`(0x6b)
- **div r/m**：无符号。`EDX:EAX ÷ r/m`，商→EAX，余→EDX；b 形式用 AX 做被除数
- **idiv**：有符号版本，余数符号跟随被除数
- 除数为 0 或商溢出会触发 #DE 异常——测试不覆盖，不用管

### cltd / cwtl（框架已实现，理解即可）

- `cltd`(0x99)：把 EAX 符号扩展到 EDX:EAX → `REG(R_EDX) = -(MSB(REG(R_EAX)))`
- `cwtl`(0x98)：AX→EAX（l）或 AL→AX（w）符号扩展

### 字符串指令与 rep（框架已实现）

- movs/stos/scas/lods 都按 DF 增/减 DATA_BYTE
- `rep` 前缀：`while (ECX != 0) { 执行后面的串指令; ECX--; }`；框架 rep.c 里对 repz scas/cmps（ZF 即退出）留了 TODO 注释，PA2 测试不需要

## 3.5 测试用例与推进顺序

```makefile
# 工程根 Makefile: 改 USERPROG 逐个测
USERPROG := obj/testcase/struct
```

指导书推荐顺序：**1. 其它 → 2. struct → 3. string → 4. hello-str**。

- `hello-inline-asm`、`hello`：需要系统调用（PA4），**跳过**
- `integral`、`quadratic-eq`：需要先完成必做任务3的 FLOAT（Makefile 已对它们单独加 `-O2` 消除浮点指令）
- `print-FLOAT`：需要选做任务2的劫持
- `matrix-mul` 运行较慢（几十万个点），耐心等
- 鼓励自写测试用例（先用 printf 在 GNU/Linux 生成"标准答案数组"，再改成 nemu_assert，放 `testcase/src/`）

## 3.6 验收

所有能跑的测试用例 HIT GOOD TRAP + `git commit`。

## 3.7 实测补齐：静态统计之外的指令

反汇编统计能覆盖 90% 的槽位，但下面这些是**跑起来才暴露**的，值得单独记一笔：

| opcode | 指令 | 为什么会出现 |
|---|---|---|
| `0f ac /r ib` | **shrd r/m, r, imm8** | `F_mul_F` 里 `((int64_t)a * b) >> 16` 被 `-O2` 编译成 `imull` + **`shrd $0x10,%edx,%eax`**。这是 integral / quadratic-eq 最后一个卡点，`integral` 的日志停在 `801179: popl %ebp`，下一条正是 `0f ac d0 10` |
| `0f a4 /r ib` | **shld r/m, r, imm8** | 左移 64 位时的对称形式，一并实现 |
| `0f 1f /0` | `nop`（多字节） | 汇编器做对齐填充时会生成 `nopl 0x0(%eax)` 这类多字节 nop |
| `f0` | `lock` 前缀 | 单 CPU 的 NEMU 无需真正加锁，`exec(eip+1) + 1` 跳过即可 |
| `fc` / `fd` | `cld` / `std` | 串指令的 DF 方向位；框架初值 DF=0，但显式实现更稳 |
| `a6/a7`、`ac/ad` | `cmps` / `lods` | 指导书串指令清单里的项；同时 `rep.c` 的 `assert` 会检查这些 opcode |

### 顺带修正的框架细节

- **单操作数 `mul` / `imul` / `div` / `idiv` 的 8/16 位形式**：框架原版对被除数一律用整个 `REG(R_EAX)`（32 位），8 位除法应取 `AX`、商放 `AL` 余放 `AH`，16 位应取 `DX:AX`、商放 `AX` 余放 `DX`。已按 `DATA_BYTE` 分别处理。
- **`inc`/`dec` 的 OF**：原写法 `result == 0x80000000` 只对 32 位成立，16/8 位应比较本位宽度的符号位模式，已改为按 `DATA_BYTE` 计算。
- **`sub`/`cmp`/`sbb` 的 CF**：CF 是"无符号借位"，即 `dest < src`（`sbb` 还要把 CF 计入减数）。原写法 `result > op_dest->val` 在 `dest == src` 时会把 CF 判成 1，`je`/`jb` 会跟着错。
- **`neg` 的 CF/OF**：CF = `操作数 != 0`（0 减 0 无借位）；OF 只在操作数是最小负数（0x8000...）时置 1。

---

# 4 必做任务3：实现 binary scaling / FLOAT（阶段2）

## 4.1 改哪些文件

| 文件 | 动作 |
|---|---|
| `lib-common/FLOAT.h` | 实现 4 个 inline 函数：F2int、int2F、F_mul_int、F_div_int |
| `lib-common/FLOAT/FLOAT.c` | 实现 4 个函数：f2F、F_mul_F、F_div_F、Fabs（sqrt/pow 框架已写好，pow PA4 才用） |
| `lib-common/FLOAT/Makefile.part` | 补 FLOAT.o 和 FLOAT_vfprintf.o 两条编译规则 |
| `Makefile`（工程根） | 取消 `FLOAT := obj/$(LIB_COMMON_DIR)/FLOAT/FLOAT.a` 的注释 |

## 4.2 怎么改

### ① FLOAT.h（typedef int FLOAT 已给）

```c
static inline int F2int(FLOAT a)      { return a >> 16; }
static inline FLOAT int2F(int a)      { return a << 16; }
static inline FLOAT F_mul_int(FLOAT a, int b) { return a * b; }
static inline FLOAT F_div_int(FLOAT a, int b) { return a / b; }
```

### ② FLOAT.c（f2F / F_mul_F / F_div_F 见 1.10 节代码）

```c
FLOAT F_mul_F(FLOAT a, FLOAT b) { return ((int64_t)a * b) >> 16; }
FLOAT Fabs(FLOAT a)             { return a < 0 ? -a : a; }
```

本仓库的三个补充细节（都是实测踩出来的）：

1. **`FLOAT.c` 要自己 `#include <stdint.h>`**。`FLOAT.h` 只 include 了 `trap.h`，没有 `uint32_t`/`int64_t`，直接写 `int64_t` 会报 `'int64_t' undeclared`。
2. **`F_mul_F` 的 64 位乘法会被 `-O2` 编译出 `shrd`**。`(int64_t)a * b` 是 64 位中间结果，右移 16 位时 gcc 用 `imull` 取高 32 位、再用 `shrd $0x10,%edx,%eax` 把它接回来——所以**必须先实现 SHRD**（见 [3.7 节](#37-实测补齐静态统计之外的指令)），否则 integral / quadratic-eq 会以 invalid opcode 收场。
3. **`f2F` 要做舍入与饱和**。1.10 节的写法只做了截断，且对 `exp==0`（0 与非规格化数）、`exp==0xff`（inf/NaN）、以及 `|a| ≥ 2^15`（超出 16.16 范围）没有防护，`mantissa >> 134` 之类的移位是未定义行为。本仓库的实现：

```c
FLOAT f2F(float a) {
    union { float f; uint32_t u; } p;      /* 取位模式，绝不碰浮点运算 */
    p.f = a;
    int sign = (int)(p.u >> 31);
    int exp  = (int)((p.u >> 23) & 0xff);
    uint32_t frac = p.u & 0x7fffff;

    if(exp == 0)   { return 0; }                        /* 0 或非规格化数，下溢 */
    if(exp == 0xff){ return sign ? -0x7fffffff - 1 : 0x7fffffff; }  /* inf/NaN 饱和 */

    uint32_t mantissa = frac | 0x800000;                /* 补上隐含的 1 */
    int shift = exp - 127 - 23 + 16;                    /* 目标缩放 a × 2^16 */

    int val;
    if(shift >= 0) {
        if(shift > 7) { return sign ? -0x7fffffff - 1 : 0x7fffffff; }  /* 溢出饱和 */
        val = (int)(mantissa << shift);
    } else {
        int rshift = -shift;
        if(rshift > 31) { return 0; }
        val = (int)(mantissa >> rshift);
        if((mantissa & ((1u << rshift) - 1)) >= (1u << (rshift - 1))) { val ++; }
        /* 四舍五入：余数 ≥ 半个 ulp 就进位，比纯截断更接近真值 */
    }
    return sign ? -val : val;
}
```

自检：`objdump -d obj/lib-common/FLOAT/FLOAT.o | grep -cE "fld|fst|fmul|fdiv|fadd|fsub|fild|fist"` 必须输出 **0**（本仓库实测为 0）。

> [!warning] F_div_F 为什么必须内联汇编
> `((int64_t)a << 16) / b` 这种 64 位除法在 gcc -m32 下会调用 libgcc 的 `__divdi3`，NEMU 的运行时环境没有它 → 链接/运行失败。用 `idivl` 内联汇编做 64/32 除法（代码见 1.10 节）。64 位**乘法** gcc 会内联成几条 imul/mul，没问题。

### ③ lib-common/FLOAT/Makefile.part（"TODO: complete the following rules" 处）

```makefile
$(FLOAT_O): lib-common/FLOAT/FLOAT.c lib-common/FLOAT.h lib-common/trap.h
	mkdir -p $(dir $@)
	$(CC) $(CFLAGS) -m32 -O2 -fno-if-conversion -fno-builtin \
		-I$(LIB_COMMON_DIR) -o $@ $<

$(FLOAT_VFPRINTF_O): lib-common/FLOAT/FLOAT_vfprintf.c lib-common/FLOAT.h lib-common/trap.h
	mkdir -p $(dir $@)
	$(CC) $(CFLAGS) -m32 -O2 -fno-if-conversion -fno-builtin \
		-fno-stack-protector -D_FORTIFY_SOURCE=0 \
		-I$(LIB_COMMON_DIR) -o $@ $<
```

要求核对（指导书原文）：只编译不链接；`-m32 -O2 -fno-if-conversion -fno-builtin`（FLOAT_vfprintf.o 额外 `-fno-stack-protector -D_FORTIFY_SOURCE=0`）；`-I lib-common` 搜索头文件；输出到 `obj/lib-common/`（`mkdir -p` 建目录）。`CFLAGS` 本身已含 `-MMD -Wall -Werror -c`，别把 `-c` 丢了。

### ④ 工程根 Makefile

```makefile
FLOAT := obj/$(LIB_COMMON_DIR)/FLOAT/FLOAT.a    # 取消第13行注释
```

> [!note] 顺序不能动
> 这行必须保持在 `include lib-common/FLOAT/Makefile.part` **之前**（Makefile.part 用 `$(FLOAT)` 推导目标名），原文件位置就是对的，只管取消注释。testcase 链接规则里已经写好依赖 `$(FLOAT)`，不用改 testcase/Makefile.part。

## 4.3 验收

`make run` 跑 `obj/testcase/integral` 和 `obj/testcase/quadratic-eq`，HIT GOOD TRAP。

---

# 5 必做任务4：表达式求值支持变量（阶段3）

## 5.1 原理

`p test_data` → 词法分析认出一个**标识符** token → 拿它去**符号表**查 → 找到 `Type==OBJECT` 且名字匹配的表项 → 返回 `st_value`（变量地址）。框架 `nemu/src/monitor/debug/elf.c` 的 `load_elf_tables()` 已经从可执行文件里抽好了：

```c
static char *strtab = NULL;          // 字符串表
static Elf32_Sym *symtab = NULL;     // 符号表
static int nr_symtab_entry;          // 表项数
```

三个都是 static——**要么去掉 static 加 extern 声明，要么在 elf.c 里加两个访问函数**（推荐后者，改动小且规范）。框架的函数名是 `load_elf_tables`（课件里写的 `load_table()` 是旧名）。

## 5.2 改动步骤

> [!note] 本仓库的做法
> 访问接口统一放在新头文件 `nemu/include/monitor/symbol.h` 里，实现写在 `elf.c`（因为 `symtab`/`strtab`/`nr_symtab_entry` 是那里的 `static`），对外提供四个函数：`symtab_entry_count()`、`symtab_entry(i)`、`strtab_base()`、`find_func_name(addr)`，再加一个给表达式用的 `find_symbol_addr(name, &addr)`——**把符号表细节关在 elf.c 内部**，`expr.c` / `ui.c` 只 include 这个头文件，不必接触 `Elf32_Sym` 和 `<elf.h>`。

### ① `nemu/src/monitor/debug/elf.c` — 加访问接口

```c
/* 文件末尾追加 */
int symtab_entry_count() { return nr_symtab_entry; }
const Elf32_Sym *symtab_entry(int i) { return &symtab[i]; }
const char *strtab_base() { return strtab; }

/* 顺便加一个"按地址找函数名"的辅助函数, bt 命令(选做1)也要用 */
const char *find_func_name(swaddr_t addr) {
    int i;
    for (i = 0; i < nr_symtab_entry; i++) {
        if (ELF32_ST_TYPE(symtab[i].st_info) == STT_FUNC &&
            symtab[i].st_value <= addr &&
            addr < symtab[i].st_value + symtab[i].st_size) {
            return strtab + symtab[i].st_name;
        }
    }
    return "???";
}
```

声明加到 `nemu/include/monitor/monitor.h`（或 nemu.h）。

### ② `nemu/src/monitor/debug/expr.c` — 三处改动

1. enum 加 token 类型 `SYM`；
2. rules[] 加正则（**必须放在十六进制规则之后**，否则 `0x123` 可能被标识符规则截胡；放在寄存器规则附近即可）：

```c
{"[A-Za-z_][A-Za-z0-9_]*", SYM},
```

3. `get_value()`（或 eval 的单 token 分支）里处理 SYM：

```c
if (t->type == SYM) {
    int i;
    for (i = 0; i < symtab_entry_count(); i++) {
        const Elf32_Sym *s = symtab_entry(i);
        if (ELF32_ST_TYPE(s->st_info) == STT_OBJECT &&
            strcmp(strtab_base() + s->st_name, t->str) == 0) {
            return s->st_value;      // 统一返回"地址"
        }
    }
    printf("unknown symbol '%s'\n", t->str);
    *success = false;   // 视你的函数结构传递失败标志
    return 0;
}
```

expr.c 顶部加 `#include <elf.h>`、`#include <string.h>`。

> [!warning] expr.c 里还有两处「不加上就出错」的地方
> 只在 `get_value()` 里认 SYM 是不够的，另外两处必须同步：
>
> 1. **单 token 分支**：`eval()` 的 `l == r` 分支原本写 `if(type == NUM || type == REG)`，要改成 `|| type == SYM`，并在里面真正做符号解析（成功返回地址，失败要 `*suc = false`）。否则 `p test_data` 会当成"求值成功、值为 0"。
> 2. **一元/二元的歧义判定**：`eval()` 找最低优先级运算符时，用「前一个 token 是不是值」来判断 `-`/`*` 是一元还是二元，原代码只认 `NUM`/`REG`/`RP`：
>
>    ```c
>    if((type == MINUS || type == MUL) &&
>        (i == l || !(tokens[i-1].type == NUM ||
>                     tokens[i-1].type == REG ||
>                     tokens[i-1].type == SYM ||   /* ← 不加这行 */
>                     tokens[i-1].type == RP)))
>        continue;      /* 这个 - 或 * 被当成一元运算符，不当候选 */
>    ```
>
>    少这一行，`*(test_data + 12)` 里的 `*` 会被误判成"一元乘"，表达式解析直接错位。

## 5.3 使用方式（与 GDB 的差别）

NEMU 没实现类型系统，**变量一律返回地址**，取值要手动解引用：

```
(nemu) p test_data          # 0x1000c0   变量地址（与 readelf 符号表 Value 一致）
(nemu) p *(test_data + 12)  # 0x7fffffff test_data[3]，每个元素 4 字节
(nemu) p *test_data         # 0x0        test_data[0]
(nemu) p $eax               # 0x4734e33b 寄存器照旧用 $ 前缀
(nemu) p 1 + 2 * 3          # 0x7        优先级与括号
```

## 5.4 验收（已实测）

```
$ objcopy -S -O binary obj/testcase/add entry     # MODE=user 下让 NEMU 直接跑 add
$ ./obj/nemu/nemu obj/testcase/add
(nemu) p *(test_data + 12)
0x7fffffff        ← 自动评测平台的阶段3 测试点就是这一条
(nemu) p test_data
0x1000c0          ← readelf -sW obj/testcase/add 中 test_data 的 Value
```

`p *(test_data + 12)` 能取到 `0x7fffffff`，说明三件事同时成立：**符号名解析正确**、**16 进制立即数与加法优先级正确**、**一元 `*` 解引用走的是 `swaddr_read` 而不是宿主 C 指针**。git commit。

---

# 6 选做任务1：bt 命令打印栈帧链（阶段3）

## 6.1 原理

栈帧链 = 单链表，头指针 = 当前 %ebp：

```c
typedef struct {
    swaddr_t prev_ebp;    // 旧ebp, 类似next指针
    swaddr_t ret_addr;    // 返回地址, 在ebp+4
    uint32_t args[4];     // 实参, 在ebp+8/12/16/20
} PartOfStackFrame;
```

> [!important] 不能用 C 指针解引用！
> prev_ebp 是**用户程序的地址**，直接 `((PartOfStackFrame*)ebp)->prev_ebp` 是拿 NEMU 宿主进程的内存当用户内存解引用 → 必然出错。**每个字段都要用 `swaddr_read(地址, 4)` 读**。

## 6.2 改动：`nemu/src/monitor/debug/ui.c`

```c
static int cmd_bt(char *args) {
    uint32_t ebp = cpu.ebp;
    int frame = 0;
    while (ebp != 0) {
        uint32_t prev_ebp = swaddr_read(ebp, 4);
        uint32_t ret_addr = swaddr_read(ebp + 4, 4);
        printf("#%d 0x%08x in %s (", frame++, ret_addr, find_func_name(ret_addr));
        int a;
        for (a = 0; a < 4; a++) {                       // 强制打印前4个参数
            printf("%s0x%08x", a ? ", " : "", swaddr_read(ebp + 8 + 4*a, 4));
        }
        printf(")\n");
        ebp = prev_ebp;
    }
    return 0;
}
```

cmd_table[] 加 `{ "bt", "Print the stack frame chain", cmd_bt },`。

## 6.3 验收（已实测）

在 add.c 的 `add()` 里临时插 `set_bp()` → `make run` → `c`，断点触发后输入 `bt`：

```
Hit breakpoint at eip = 0x0010001b
(nemu) bt
#0 0x00100073 in main (0x00000000, 0x00000000, 0x00000000, 0x00000000)
#1 0x0010000f in _start (0x00000000, 0x00000000, 0x00000000, 0x00000000)
```

`#0` 的返回地址落在 `main` 里、`#1` 落在 `_start` 里，函数名由 `find_func_name()` 通过 FUNC 符号的 `value ~ value+size` 区间判定。

> [!warning] `_start` 这类符号 size 为 0
> `readelf -sW obj/testcase/add` 里 `_start` 是 `NOTYPE` 且 `Size = 0`，用 `value <= addr < value + size` 判断永远不成立，会打印成 `???`。本仓库的 `find_func_name()` 改成：**size 为 0 的符号视为「其后所有地址都属于它」**，并在多个候选里取 `st_value` 最大（最内层）的那个。
>
> 验证完记得把 `add.c` 里的 `set_bp()` 删掉（本仓库用 `git checkout` 还原，并确认与上游 `origin/master` 完全一致）。

---

# 7 必做任务5：实现 loader（阶段4）

## 7.1 改哪些文件

| 文件 | 动作 |
|---|---|
| `kernel/src/elf/elf.c` | 改魔数 + 写加载循环（唯一的核心代码） |
| `testcase/Makefile.part` | 改用户程序链接选项 |
| `Makefile`（工程根） | ENTRY 改成 kernel |

## 7.2 kernel/src/elf/elf.c — 完整实现

```c
uint32_t loader() {
    Elf32_Ehdr *elf;
    Elf32_Phdr *ph = NULL;
    uint8_t buf[4096];

    ramdisk_read(buf, ELF_OFFSET_IN_DISK, 4096);   // 从ramdisk读文件头
    elf = (void *)buf;

    /* 1. 校验魔数: "\x7fELF" 按小端解释成 0x464c457f */
    const uint32_t elf_magic = 0x464c457f;         // 替换原来的 0xBadC0de
    uint32_t *p_magic = (void *)buf;
    nemu_assert(*p_magic == elf_magic);

    /* 2. 遍历程序头表, 加载每个PT_LOAD段 */
    ph = (void *)buf + elf->e_phoff;
    int i;
    for (i = 0; i < elf->e_phnum; i++) {
        if (ph[i].p_type == PT_LOAD) {
            /* 文件中[Offset, Offset+FileSiz) → 内存[VirtAddr, VirtAddr+FileSiz) */
            ramdisk_read((void *)ph[i].p_vaddr, ph[i].p_offset, ph[i].p_filesz);

            /* 内存[VirtAddr+FileSiz, VirtAddr+MemSiz) 清零(.bss) */
            memset((void *)(ph[i].p_vaddr + ph[i].p_filesz), 0,
                   ph[i].p_memsz - ph[i].p_filesz);

#ifdef IA32_PAGE
            extern uint32_t cur_brk, max_brk;
            uint32_t new_brk = ph[i].p_vaddr + ph[i].p_memsz - 1;
            if (cur_brk < new_brk) { max_brk = cur_brk = new_brk; }
#endif
        }
    }

    volatile uint32_t entry = elf->e_entry;        // 3. 返回入口地址
    return entry;
}
```

> [!warning] 原框架是死循环
> 原代码 `for(; true; )` 里 ph 从未更新——是故意留的坑。要自己把循环变量、ph 遍历写对，否则 NEMU 卡死。
> 直接往 `p_vaddr` 写内存是安全的：kernel 跑在无分页的物理地址空间（IA32_PAGE 未定义），vaddr 即物理地址；`ramdisk_read` 内部就是 `memcpy`。

## 7.3 两处 Makefile 修改（用 `MODE` 切换，两种环境都保留）

**`testcase/Makefile.part`**（用户程序改从 0x800000 附近链接，避免和 0x100000 处的 kernel 冲突；入口改 main）：

```makefile
ifeq ($(MODE),kernel)
testcase_LDFLAGS := -m elf_i386 -e main -Ttext-segment=0x00800000
else
testcase_LDFLAGS := -m elf_i386 -T testcase/user.ld
endif
```

**工程根 `Makefile`**（NEMU 从 kernel 开始执行，kernel 由 monitor 加载到 0x100000）：

```makefile
MODE ?= user
ifeq ($(MODE),kernel)
ENTRY := $(kernel_BIN)
else
ENTRY := $(USERPROG)
endif
```

> [!important] 为什么不是直接把 ENTRY 改掉
> 直接写死 `ENTRY := $(kernel_BIN)` 会让**阶段1/2 的非 kernel 环境失效**：NEMU 的 `load_entry()` 永远会把 `entry` 装到 0x100000 并从那里开始执行，`entry` 一旦变成 kernel，直接跑用户程序就变成了跑 kernel。而阶段1/2（60 分）和阶段4（30 分）要求的正是两种不同的环境，**只能靠切换**。课程评测脚本与框架的默认值都是非 kernel 环境，所以本仓库把 `MODE` 的默认值设为 `user`，保持与框架原状一致；阶段4 用 `make MODE=kernel ...` 显式打开。

## 7.4 原理回顾（对应 1.12 节）

1. NEMU `restart()` → `init_ramdisk()`：用户 ELF → 内存地址 0
2. `load_entry()`：entry（现在是 **kernel**，`make kernel` 编译）→ 0x100000
3. NEMU 执行 kernel：start.S 设栈 → init() → init_cond() → Log()（无输出）→ **loader()**
4. loader 把用户程序各 LOAD 段搬到 0x800000 附近，返回 e_entry
5. kernel 跳转 `((void(*)(void))eip)()` 执行用户程序

## 7.5 验收（已实测）

```bash
make clean-testcase && make MODE=kernel testcase && make MODE=kernel entry
# 逐个跑（test.sh 亦可）：30/30 HIT GOOD TRAP
make MODE=kernel test
```

实测：**30/30 PASS**（kernel 加载环境，用户程序链接在 0x800000，入口 `main`）。

`make test` 会把**全部** `testcase_BIN` 跑一遍，其中框架自带但不在 PA2 评测名单里的用例失败属正常：

| 用例 | 结果 | 原因 |
|---|---|---|
| 30 个评测用例 | ✅ PASS | — |
| `matrix-mul` | ✅ PASS | 计算量大但只需已实现的指令 |
| `mov` | ⚠️ 未编入 `testcase_BIN` | 它是 `.S`，用 `-Ttext=0x100000` 单独链接，与 kernel 冲突，非评测项 |
| `hello`、`hello-inline-asm` | ❌ FAIL | 需要 `int 0x80` 系统调用（PA4） |
| `print-FLOAT` | ❌ FAIL | 需要选做2 的运行时劫持 |

失败的用例会留下 `xxx-log.txt`，通过后自动删除。git commit。

---

# 8 选做任务2：print-FLOAT 运行时劫持（了解思想即可）

目标：让 uclibc 的 `%f` 格式化自己定义的 FLOAT 类型。**不修改库源码，而是运行时改二进制**（self-modifying code）。

1. `make pa2-7` 生成 GNU/Linux 版 `obj/testcase/print-FLOAT-linux`（直接运行输出 0.000000，因为还没劫持）
2. 在 `lib-common/FLOAT/FLOAT_vfprintf.c` 的 `modify_vfprintf()` 中：
   - 找到 `_vfprintf_internal` 里调用 `_fpmaxtostr` 的那条 `e8`（call rel32）指令——**不能写死绝对地址**（重编译/换程序就变），要用"相对函数首地址的偏移 o 不变"这一事实：`call地址 = _vfprintf_internal + o`（o 从反汇编得出）
   - 把 rel32 偏移量加上 `format_FLOAT - _fpmaxtostr`，调用目标就改成了 `format_FLOAT`
   - 代码段只读 → 先 `mprotect(..., PROT_READ|PROT_WRITE|PROT_EXEC)`（搬进 NEMU 前删掉这个系统调用）
   - 压参数：原来第 2 个参数用 3 字节浮点指令压栈，改用 `push`（不足 3 字节用 nop 补齐），并修正前一条分配栈空间的 sub 指令
   - 清理残留浮点指令 → nop 覆盖
3. NEMU 里仍会遇到浮点指令 → 再写 `modify_ppfs_setargs()`：在 `_ppfs_setargs` 的 switch-case 的 float 分支开头放一条 jmp 跳到 long long 分支（64 位取参绕开浮点）
4. 实现 `format_FLOAT()`：FLOAT → 十进制字符串，截断保留 6 位小数

完成 = NEMU 里跑通 print-FLOAT。核心收获：**代码即数据**——冯诺依曼体系下改内存里的字节就能改程序行为。

---

# 9 六道思考题要点

| # | 问题 | 答案要点 |
|---|---|---|
| 1 | main 返回到哪里？ | NEMU：返回到 `start.S` 里 `call main` 的下一条指令——`HIT_GOOD_TRAP`（置 eax=0 后执行 0xd6 触发 nemu_trap 结束）。GNU/Linux：返回到 libc 的启动代码（crt1.o 的 `_start` → `__libc_start_main`），它再调用 `exit()` 通过系统调用把控制权交给内核。这就是"运行时环境负责销毁程序" |
| 2 | FLOAT vs float 的取舍？ | 都 32 位、都表示 2^32 个数，但数集不同：float 范围 ±3.4×10^38 但相对精度 2^-24（指数分布、越 大越稀疏）；FLOAT 范围只有约 ±32768，绝对精度恒定 2^-16（均匀分布）。FLOAT 乘除要移位修正、易溢出；但纯整数运算快、无需 FPU。本质是**表数范围 vs 精度分布 vs 速度**的 tradeoff |
| 3 | 消失的符号？ | 宏 NR_DATA 在预处理阶段就被替换，编译后不存在；局部变量 c、形参 a/b 分配在栈帧里，通过 ebp±偏移访问，不需要名字。**符号 = 参与链接/有固定地址的实体**（全局变量、静态变量、函数） |
| 4 | 堆和栈在哪里？ | 可执行文件只含"静态"内容（代码+已初始化数据+bss大小信息）；栈：运行时环境设定 %esp 初值（NEMU 在 0x8000000 附近，程序动态向下生长）；堆：程序运行时通过 brk/sbrk、malloc 向系统申请，由 OS/运行时环境管理。它们生命周期是运行时动态的，编译期无法确定大小 |
| 5 | 如何识别不同格式的可执行文件？ | **魔数（magic number）**：ELF 开头 4 字节 `7f 45 4c 46`（\x7fELF），PE 开头 "MZ"。内核 exec 时校验魔数不符 → 报"格式错误"（loader 里那个 nemu_assert 干的就是这事） |
| 6 | FileSiz 和 MemSiz？ | FileSiz=segment 在**文件**中占的字节数（磁盘空间宝贵）；MemSiz=在**内存**中占的字节数。MemSiz ≥ FileSiz，因为 .bss（未初始化/初始化为0的全局变量）在文件里不占空间（全 0 无需存储），加载时由 loader 把 `[VirtAddr+FileSiz, VirtAddr+MemSiz)` 清零。这是 ELF 的空间优化 |

---

# 10 常见坑与调试技巧

## 10.1 高频坑（按踩雷概率排序）

1. **Intel/AT&T 源目的顺序反了** → cmp 写成"源-目的"，CF/OF 全错，je 永远不跳或永远跳
2. **相对跳转基准搞错**：rel 是相对**下一条指令**的偏移。本框架里 do_execute 时 cpu.eip 还指向本指令首址，`cpu.eip += rel` 后框架再 `+instr_len`，正好对；**ret 要 `- 指令长度`**（见任务1⑥）
3. **decode_si 忘了符号扩展**：直接 `op_src->simm = instr_fetch(...)` 读 0xff 得 255 而不是 -1 → cmp $-1 错。必须 `(DATA_TYPE_S)` 强转
4. **0x66 前缀下的 16 位寄存器**：`movw` 操作的是 ax/cx... 不是 eax/ecx。模板里用 `REG(index)` 自动适配，别手写 `reg_l`
5. **test/cmp 忘了"不写回"** → 目的操作数被破坏，跑着跑着寄存器莫名变化
6. **push %esp / pop %esp 的顺序问题**：push 压入的是**减 4 之前**的 esp 值；pop %esp 写入的是弹出的值。先取值再动 esp（见任务1④⑤）
7. **EFLAGS 忘记初始化** → ZF 初值随机，je 行为不稳定
8. **CF/OF 公式记混**：CF 看无符号（结果绕回），OF 看有符号（同号相加得异号/异号相减得与被减数异号）。cmp 与 sub 公式相同（cmp 就是不写回的 sub）
9. **0x83 的立即数是符号扩展的 imm8**，译码必须走 si 系列；0x81 才是 imm32
10. **组指令填错槽位**：`make_group` 的 8 个槽位是 ModR/M 的 reg/opcode 域（byte>>3）&7，不是 R/M 域。0x83/7 是 cmp 不是别的
11. **2 字节指令的 eip 基准**：`_2byte_esc` 传进来的 eip 指向第二个 opcode 字节，ModR/M 在 `eip+1`（对照 movext-template.h 的 movzb 写法）
12. **f2F 用了浮点运算** → 生成 x87 指令（fld/fmul...），NEMU 不支持。必须 union/memcpy 取位模式 + 整数移位
13. **F_div_F 直接写 64 位除法** → gcc 调 `__divdi3`，链接错误。用 idivl 内联汇编
14. **loader 的 ph 没遍历**（原框架是 `for(;true;)` 死循环占位）或**忘了 BSS 清零** → 程序数据区有脏数据，assert 随机炸
15. **loader 忘了改两处 Makefile** → 用户程序还在 0x100000 和 kernel 打架，或 NEMU 还直接跑用户程序
16. **bt 里直接解引用用户地址** → 必须 swaddr_read
17. **宏展开看不懂** → `make cpp`，然后读 `nemu/src/cpu/exec/data-mov/mov.c.i`，宏的谜底全在里面

### 写代码时才会撞上的 6 个坑（本次实测）

18. **模板里的辅助静态函数名必须带 SUFFIX**。`do_execute` 不是普通标识符，而是宏 `#define do_execute concat4(do_, instr, _, SUFFIX)`，所以对 3 个 `DATA_BYTE` 展开也不会撞名。若图省事写 `static void do_execute_imm()`，同一个 `.c` 里展开 2 次就是 `error: redefinition of 'do_execute_imm'`。正确写法：

    ```c
    static void concat(do_imul_imm_, SUFFIX) () { ... }
    make_helper(concat(imul_i_rm2r_, SUFFIX)) {
        int len = concat(decode_i_rm2r_, SUFFIX)(eip + 1);
        concat(do_imul_imm_, SUFFIX)();
        return len + 1;
    }
    ```

19. **一个 `.c` 只能 include 一个模板文件**。`template-start.h` 会 `#define SUFFIX`，`template-end.h` 会 `#undef` 它，但**都不管 `instr`**；连续 include 两个模板 → `instr` 重定义 → `-Werror` 直接编译失败。
20. **`OPERAND_W` 只能用在模板里**。它定义在 `cpu/exec/template-start.h`，`push.c` / `pop.c` 这种手写 `.c` 里要用 `write_operand_b/w/l(op, val)`（声明在 `cpu/decode/decode.h`）。写 `pop r/m` 时我就是这么被编译器拦下来的。
21. **`-O2` 会让 gcc 生成 `shrd` / `shld`**。任何 64 位中间量的移位都可能被拆成 `imull` + `shrd`，别以为"统计过反汇编"就万事大吉（详见 [3.7](#37-实测补齐静态统计之外的指令)）。
22. **框架会在编译/运行时自动 `git commit`**。`make run/test/gdb` 和编译 NEMU/kernel 的规则里都有 `$(call git_commit, ...)`，而它的实现是 `git add . -A`——**你在工作区里的任何临时改动都会被顺手提交**。本次调试 `bt` 时往 `add.c` 插的 `set_bp()` 就被 `compile NEMU` 那条提交带进了历史，事后得 `git checkout` 还原并确认 `md5sum` 与 `origin/master` 一致。**调试用的临时改动，要么先提交别的工作，要么改完立刻还原。**
23. **切换 `MODE` 后必须 `make clean-testcase`**。链接地址写在 `testcase_LDFLAGS` 里，而它不在 make 的依赖图中，不重编就会拿旧地址的二进制去跑（表现为大面积 FAIL 且看不出原因）。

## 10.2 调试工具箱

| 手段 | 用法 |
|---|---|
| invalid opcode 信息 | eip 对照 `obj/testcase/xxx.txt` 反汇编，区分"没实现"vs"实现错" |
| `si N` 单步 + `info r` | 逐条指令看寄存器变化 |
| `x N addr` 扫内存 | 检查数组/栈内容 |
| 监视点 `w $ebp == 0` / `w *(地址)` | 变化时自动停下（cpu_exec 里 check_watchpoint） |
| `set_bp()` 源码断点 | 用户程序里插入 int3 |
| nemu_assert | 用户程序内的自动断言 |
| Log()（NEMU 侧） | 输出到 log.txt，比 printf 干净 |
| `make cpp` | 生成 .i 预处理结果，调试宏必看 |
| `make gdb` | 用宿主 gdb 调 NEMU 本身（配合 `-ggdb3`） |

---

# 11 提交要求与自查表

## 11.1 自查表（✅ = 本次已实测通过）

- [x] 必做任务1：`obj/testcase/mov-c` → HIT GOOD TRAP
- [x] 必做任务2：30 个评测用例全部 HIT GOOD TRAP（非 kernel 环境）
- [x] 必做任务3：integral、quadratic-eq 通过；`FLOAT.o` 中 x87 指令数 = 0；`FLOAT/Makefile.part` 四条要求（只编译不链接 / `-m32 -O2 -fno-if-conversion -fno-builtin` / `-I lib-common` / 输出到 `obj/lib-common/`）均满足
- [x] 必做任务4：`p *(test_data + 12)` = `0x7fffffff`，`p test_data` = `0x1000c0`
- [x] 选做任务1：`bt` 打印出 `main` / `_start` 两级栈帧，函数名正确
- [x] 必做任务5：30/30 用例在 kernel 加载环境（`MODE=kernel`）下 HIT GOOD TRAP
- [ ] 选做任务2：print-FLOAT 劫持（未做，思路见第 8 节）
- [x] 未修改任何脚本 / Makefile 框架结构；全程 `-Wall -Werror` 编译无警告
- [x] git log 分阶段提交（指令集+FLOAT / 调试器 / loader）
- [x] `.gitignore` 已完善，并确认 `git ls-files -i -c --exclude-standard` 为空（不会误伤已跟踪文件）
- [ ] `make submit` 生成 学号-PA2.zip，压缩包内不要中文名
- [ ] 实验报告"学号-PA2.pdf"传智慧树：含任务自查表、遇到的问题与解决、心得；**不要**大段贴讲义/无解释贴代码

## 11.2 本仓库改动清单（写报告时的"我做了什么"）

**新增/改写的 NEMU 指令实现**（`nemu/src/cpu/exec/`）

| 目录 | 内容 |
|---|---|
| `arith/` | add、adc、sub、sbb、cmp、inc、dec、neg、mul、imul、div、idiv（模板 + `.c` + `.h`） |
| `logic/` | and、or、xor、not、test、shl、shr、sar、shld、shrd、setcc |
| `control/` | jmp、jcc、call、ret、leave |
| `data-mov/` | mov、xchg、movext(movsx/movzx)、cltd/cwtl、push、pop |
| `string/` | movs、stos、scas、lods、cmps、rep/repnz |
| `misc/` | lea、nop、nop_2b、int3、clc/stc/cli/sti/cld/std |
| `exec.c` | `opcode_table[256]` + `_2byte_opcode_table[256]` + group1/2/3/4/5/6/7 指令组 |
| `eflags.c`、`include/cpu/eflags.h` | `check_cc()` / `cc_name[]`，被 jcc 与 setcc 共用 |

**其他文件**

| 文件 | 改动 |
|---|---|
| `lib-common/FLOAT.h` | `F2int` / `int2F` / `F_mul_int` / `F_div_int` |
| `lib-common/FLOAT/FLOAT.c` | `F_mul_F` / `F_div_F`（内联 `idivl`）/ `f2F`（union 取位模式 + 舍入 + 饱和）/ `Fabs` |
| `lib-common/FLOAT/Makefile.part` | 补两条编译规则 |
| 工程根 `Makefile` | 取消 `FLOAT` 注释；新增 `MODE` 开关 |
| `testcase/Makefile.part` | 按 `MODE` 选链接脚本 |
| `nemu/include/monitor/symbol.h` | **新增**，符号表访问接口 |
| `nemu/src/monitor/debug/elf.c` | 魔数校验之外，加 `find_func_name()` / `find_symbol_addr()` 等 |
| `nemu/src/monitor/debug/expr.c` | 新增 `SYM` token、标识符正则、符号求值、一元判定修正 |
| `nemu/src/monitor/debug/ui.c` | 新增 `bt` 命令 |
| `kernel/src/elf/elf.c` | **loader 主体**：ELF 魔数 + 遍历 `PT_LOAD` + BSS 清零 |
| `.gitignore` | 显式列出构建产物，保留框架的"默认全忽略 + 白名单"设计 |

## 参考资料

- NJU ICS-PA 官方 GitBook（本框架前身，PA2 各节与讲义几乎一一对应）：[初出茅庐](https://nju-projectn.github.io/ics-pa-gitbook/ics2016/2.3.html)、[融会贯通](https://nju-projectn.github.io/ics-pa-gitbook/ics2016/2.4.html)、[简易调试器2](https://nju-projectn.github.io/ics-pa-gitbook/ics2016/2.5.html)、[loader](https://nju-projectn.github.io/ics-pa-gitbook/ics2016/2.6.html)
- [NJU 配套指南：浮点数的表示和运算](https://github.com/ics-nju-wl/icspa-public-guide/blob/master/ch/ch_pa-1-3_fpu.md)
- i386 手册：第 17 章（指令集细节）、附录 A（opcode map）、表 17-3/17-4（ModR/M、SIB 编码）、第 10 章（EFLAGS 初值）；配合勘误表食用
- `man 5 elf`（ELF 结构体）、`readelf -a`、`hd`（十六进制查看）
