# PA3 存储管理 — 知识点与完成教程

> 对应讲义：`PA3-存储管理.pdf`、`PA3测试用例.pdf`
> 框架：NEMU2021（TJU ICS 课程版）
> PA3 分为两部分：**PA3-1 分段机制**、**PA3-2 高速缓存**

---

## 1. PA3 做了什么

在 PA2 结束时，NEMU 的访存视角是"程序给出的地址就是物理内存地址"。PA3 要把这一层拆开，模拟 x86 真实存在的两级机制：

1. **分段机制（PA3-1）**：程序使用的是**逻辑地址**（段选择子 + 段内偏移），CPU 先用段寄存器的隐藏部分把逻辑地址翻译成**线性地址**。在本项目中线性地址等于物理地址（分页在 PA4 才引入）。
2. **高速缓存（PA3-2）**：在"访存"与"DRAM"之间插入一个 64KB、8 路组相联的 cache，所有物理访存先经过它。

完成后的访存路径：

```
swaddr_read(addr, len, sreg)      逻辑地址（段内偏移 + 段寄存器编号）
        │ seg_translate()         lnaddr = 段基址 + 偏移（PA3-1）
        ▼
lnaddr_read()                     线性地址（PA3 中未开分页，等于物理地址）
        ▼
hwaddr_read()                     物理地址
        │ cache_read()            先查缓存（PA3-2）
        ▼
dram_read()                       真实 DRAM（带 row buffer 的 DDR3 模拟）
```

---

## 2. PA3-1 分段机制 — 知识点

### 2.1 为什么需要分段

早期物理内存是"一块平地"，程序直接用物理地址，多个程序共存时互相踩踏。x86 引入分段后，程序看到的是"段内偏移"，操作系统为每个程序安排独立的段表项，地址翻译时加上段基址，实现了**地址空间的隔离**（保护模式的核心思想之一）。NEMU 的 kernel 就是以保护模式启动的。

### 2.2 段寄存器：可见部分与隐藏部分

x86 有 6 个段寄存器：ES、CS、SS、DS、FS、GS。每个由两部分组成：

| 部分 | 内容 | 程序可见性 |
|------|------|-----------|
| 可见部分 | 16 位**段选择子**（selector） | 可用 `mov` 读写 |
| 隐藏部分 | 32 位段**基址**（base）、段**界限**（limit）等 | 只能由 CPU 自动填充 |

程序只需要给出"段内偏移"，CPU 拿隐藏的 base 加偏移就得到线性地址。在 `nemu/include/cpu/reg.h` 中新增：

```c
enum { SREG_ES, SREG_CS, SREG_SS, SREG_DS, SREG_FS, SREG_GS, NR_SREG };

typedef struct {
	uint16_t val;      /* 可见部分：选择子 */
	uint32_t base;     /* 隐藏部分：基址 */
	uint32_t limit;    /* 隐藏部分：界限 */
} Sreg_State;
```

`CPU_state` 中加入 `Sreg_State sreg[NR_SREG];`，同时加入系统寄存器 `gdtr`（GDTR 的 base/limit）和 `cr0`、`cr3`（控制寄存器）。

### 2.3 GDT 与段描述符

**GDT（Global Descriptor Table）** 是一张段描述符表，**GDTR** 寄存器记录它的物理地址和长度。每个描述符 8 字节，描述一个段：

```
字节 0-1   limit 低 16 位
字节 2-4   base 低 24 位
字节 5     类型/权限（type、S、DPL、P）
字节 6     limit 高 4 位 | G 粒度位等
字节 7     base 最高 8 位
```

框架在 `lib-common/x86-inc/mmu.h` 中给出了位域结构 `SegDesc`。若 G 位（granularity）为 1，limit 以 4KB 为单位，需要 `(limit << 12) | 0xfff`。

kernel 的 `start.S` 里建了一个"平坦模型" GDT：代码段和数据段的 base 都是 0、limit 都是 0xffffffff——所以翻译出的线性地址恰好等于偏移本身，这保证 PA2 的代码在 PA3 下行为不变。

### 2.4 保护模式的启动流程（start.S 逐行解读）

```asm
lgdt    va_to_pa(gdtdesc)      # 1. 把 GDT 的地址/长度装入 GDTR
movl    %cr0, %eax             # 2. 读 CR0
orl     $0x1, %eax             # 3. 置 PE 位（Protect Enable）
movl    %eax, %cr0             # 4. 写回 CR0，进入保护模式
ljmp    $GDT_ENTRY(1), $...    # 5. 远跳转：用选择子 8 重载 CS、同时刷新 EIP
start_cond:
movw    $GDT_ENTRY(2), %ax     # 6. 选择子 16 送 AX
movw    %ax, %ds               # 7. 依次装载 DS/ES/SS
```

要点：

- **CS 不能用 mov 装载**，只能通过 far jump（`ljmp`）这类"会改变控制流"的指令改变，因为 CS 的改变必须同时决定新的 EIP。
- far jump 编码为 `EA + 偏移(4字节) + 选择子(2字节)`。
- 这五条指令就是 NEMU 需要新实现的所有系统级指令。

### 2.5 PA3 新实现的 4 类指令

| 指令 | 编码 | 作用 |
|------|------|------|
| `lgdt m` | `0F 01 /2` | 从内存读 6 字节（2 字节 limit + 4 字节 base）装入 GDTR |
| `ljmp ptr16:32` | `EA` | 取 4 字节偏移 + 2 字节选择子，查 GDT 填 CS 隐藏部分，跳转 |
| `mov sreg, r/m16` | `8E` | 装载段寄存器：查 GDT 把描述符的 base/limit 填入隐藏部分 |
| `mov r32, cr0/cr3`、`mov cr0/cr3, r32` | `0F 20 /r`、`0F 22 /r` | 读写控制寄存器（ModR/M 的 reg 字段选 CR 编号） |

### 2.6 段翻译与默认段规则

翻译本身只有一行（`nemu/src/memory/seg.c`）：

```c
lnaddr_t seg_translate(swaddr_t addr, size_t len, uint8_t sreg) {
	Assert(sreg < NR_SREG, "invalid segment register index %d", sreg);
	return cpu.sreg[sreg].base + addr;
}
```

关键在于**每条访存指令该用哪个段寄存器**（默认段规则）：

- 取指令 → **CS**（`instr_fetch` 传 `SREG_CS`）
- push/pop/call/ret/leave 等以 ESP/EBP 为基址的栈访问 → **SS**
- 其余一般数据访问 → **DS**

ModR/M+SIB 寻址时，硬件规则是：**有效地址的 base 是 ESP 或 EBP 时用 SS，否则用 DS**；`mod=0, rm=5`（纯 disp32）也用 DS。`load_addr()` 中一行完成：

```c
rm->sreg = (base_reg == R_ESP || base_reg == R_EBP) ? SREG_SS : SREG_DS;
```

### 2.7 swaddr 接口的变化（全工程传播）

`swaddr_read/swaddr_write` 增加了 `sreg` 参数后，**所有调用点**都要补上：

| 调用点 | 传入 |
|--------|------|
| `nemu/include/cpu/helper.h` 的 `instr_fetch` | `SREG_CS` |
| `nemu/src/cpu/decode/modrm.c` 的 `read_ModR_M` | `rm->sreg`（load_addr 里算好） |
| `nemu/src/cpu/decode/decode-template.h` 的 `write_operand` | `op->sreg` |
| `nemu/include/cpu/exec/template-start.h` 的 `MEM_R/MEM_W` | `SREG_DS`（被 movs/stos 等串操作使用） |
| `push/pop/call/ret/leave` | `SREG_SS` |
| 监视器 `x` 命令、表达式解引用 | `SREG_DS` |
| 监视器 `bt` 命令（走栈帧链） | `SREG_SS` |

同时 `Operand` 结构体增加 `uint8_t sreg;` 字段，解码阶段就把"这个内存操作数属于哪个段"记录下来，执行阶段直接使用。

---

## 3. PA3-2 高速缓存 — 知识点

### 3.1 为什么需要 cache

CPU 与 DRAM 的速度差上百倍。程序访存有**局部性**：

- **时间局部性**：刚访问过的数据很快会再被访问（循环、热点变量）；
- **空间局部性**：某地址被访问后，其附近地址大概率将被访问（数组、顺序取指）。

cache 用一块小而快的 SRAM 保存最近使用的 DRAM 数据块，利用局部性把平均访存时间压到接近 SRAM。

### 3.2 组织方式与地址划分

本项目实现的 cache 参数（`nemu/include/memory/cache.h`）：

```
CACHE_SIZE = 64KB，CACHE_BLOCK_SIZE = 64B，CACHE_WAY = 8 路
组数 = 64KB / 64B / 8 = 128 组
```

物理地址 32 位被切成三段：

```
┌───────────── tag ─────────────┬──── set (7位) ────┬── offset (6位) ──┐
```

- **offset**：块内偏移（64B 需要 6 位）
- **set**：组索引（128 组需要 7 位），决定去哪一组找
- **tag**：剩余高位，组内比较用

8 路组相联 = 每组有 8 行，一个块可以放在所属组的任意一行。相比直接映射冲突少，相比全相联查找便宜，是性能/成本的折中。

### 3.3 读流程 / 写策略 / 替换算法

`nemu/src/memory/cache.c` 的实现：

**读（cache_read）**

1. 由地址算出 set/tag/offset；
2. 在该组的 8 行中找 `valid && tag 匹配` 的行 → **命中**：直接从行内 data 拷出；
3. 未命中 → **缺失（miss）**：随机选一组内一行替换，从 DRAM 把整块 64B 读进行内（`cache_fill`），再返回数据；
4. **跨块访问**：若 `offset + len` 超过块边界（最多跨 2 块，因为 len ≤ 4），拆成两次块内读再拼接。

**写（cache_write）**

- 采用**写直达（write-through）**：无论命中与否都同步写 DRAM，保证 cache 与内存一致（省去了写回 write-back 的脏位/回写复杂度）；
- 命中时同时更新行内数据；未命中时**不分配**（write-no-allocate），只写 DRAM；
- 跨块写同样拆成两次。

**替换算法**：缺失时 `rand() % CACHE_WAY` 随机替换一行——硬件上常实现，效果不差，也最容易写对。

**一致性问题**：`init_cache()` 只需把所有 `valid` 清零。monitor 的 `restart()` 中 `init_ddr3()` 之后调用 `init_cache()`，因为行有效位是"相对一次运行"的状态，重启必须作废。写直达策略下不需要担心 cache 与 DRAM 数据不一致。

### 3.4 接入点

只需把 `memory.c` 中 `hwaddr_read/hwaddr_write` 从直连 DRAM 改为先过 cache：

```c
uint32_t hwaddr_read(hwaddr_t addr, size_t len) {
	return cache_read(addr, len) & (~0u >> ((4 - len) << 3));
}
void hwaddr_write(hwaddr_t addr, size_t len, uint32_t data) {
	cache_write(addr, len, data);
}
```

DRAM 层（`dram.c`，含 DDR3 row buffer 模拟）完全不用动。

---

## 4. 完成过程教程（实际操作顺序）

> 以下每一步都对应本仓库中的真实改动，改完即用容器编译验证。

### Step 0 环境与流程

```bash
# 所有编译/测试都在课程提供的 docker 环境里做（gcc-4.4 32 位）
docker start nemu-image
docker exec -it nemu-image bash
cd /home/<user>/TJUExperi/NEMU/NEMU2021
```

### Step 1 CPU 状态：段寄存器、GDTR、CR0

- `nemu/include/cpu/reg.h`：新增 `SREG_*` 枚举、`Sreg_State`；`CPU_state` 里加 `sreg[6]`、`gdtr`、`cr0`、`cr3`。
- `nemu/include/cpu/decode/operand.h`：`Operand` 加 `uint8_t sreg` 字段。

### Step 2 段翻译与描述符装载

新建 `nemu/include/cpu/seg.h`（声明）和 `nemu/src/memory/seg.c`（实现）：

- `seg_translate(addr, len, sreg)`：返回 `cpu.sreg[sreg].base + addr`；
- `load_sreg(sreg, selector)`：`GDTR.base + (selector & 0xfff8)` 处读 8 字节描述符，按 2.3 节的布局拆出 base/limit（注意 G 位换算），填入隐藏部分。`& 0xfff8` 是把选择子左 13 位（索引×8）取出，低 3 位（TI/RPL）清零。

### Step 3 访存接口全工程传播 sreg

按 2.7 节的清单逐个改调用点。注意两处编译器抓不出来的语义点：

- `helper.h` 的 `instr_fetch` 必须用 **CS**；
- `load_addr` 里 ESP/EBP 基址用 **SS** 的硬件规则。

改完 `memory.h` 的原型后编译，凡是漏改的调用点都会报"参数个数不符"，可以顺藤摸瓜。

### Step 4 四类系统指令

新建 `nemu/src/cpu/exec/system/system.c/.h`：`lgdt`、`mov_cr2r_l`、`mov_r2cr_l`、`mov_rm2sr_w`、`mov_sr2rm_w`；在 `control/jmp.c` 中加 `jmpi`；在 `exec.c` 的三张 opcode 表里接线：

- 一字节表：`0x8c → mov_sr2rm_w`，`0x8e → mov_rm2sr_w`，`0xea → jmpi`
- 二字节表：`0x20 → mov_cr2r_l`，`0x22 → mov_r2cr_l`
- group7（`0F 01`）：`/2 → lgdt`

**踩过的坑（调试记录）**：第一版 lgdt 按"eip 指向 0x0F"去 `eip+2` 取 ModR/M，结果 kernel 一启动就报物理地址越界。原因是框架的 `_2byte_esc` 分派二字节指令时**已经把 eip 推进到第二个操作码字节**（0x01），处理器收到的 eip 指向它而不是 0x0F，返回长度也要只按"0x01 + ModR/M 部分"计（0x0F 那一字节由 `_2byte_esc` 自己补 1）。用 `log.txt` / 反汇编 `objdump -d obj/kernel/kernel` 对照第一条指令 `lgdtl 0x100048` 即可定位。

### Step 5 实现 cache

新建 `nemu/include/memory/cache.h` 与 `nemu/src/memory/cache.c`（结构见第 3 节），`memory.c` 的 `hwaddr_read/hwaddr_write` 改走 cache，`monitor.c` 的 `restart()` 末尾调用 `init_cache()`。

### Step 6 打开内核的分段开关

`kernel/include/common.h`：

```c
#define IA32_SEG          /* 原来是 //#define IA32_SEG */
```

### Step 7 编译与测试

```bash
make nemu                                   # 编译 NEMU
make clean-kernel && make clean-testcase
make MODE=kernel kernel testcase            # 以 kernel 模式重编内核和测试用例
#（MODE 切换后测试用例的链接地址不同，必须 clean-testcase 重编）

# 单个用例：kernel 装入 0x100000，用户程序由 kernel loader 从 ramdisk 装载
printf 'c\nq\n' | ./obj/nemu/nemu obj/testcase/mov-c
# 期望输出：nemu: HIT GOOD TRAP at eip = ...

# 批量回归（用户模式，PA2 基线）：
make test
```

**测试结果**：

- `MODE=kernel` 下 30 个 PA3 测试用例（add、fact、if-else、max、mul-longlong、quick-sort、struct、to-lower-case、add-longlong、fib、integral、min3、pascal、select-sort、sub-longlong、wanshu、bit、gotbaha、leap-year、mov-c、prime、shuixianhua、sum、bubble-sort、hello-str、matrix-mul-small、movsx、quadratic-eq、string、switch）全部 `HIT GOOD TRAP`；
- `MODE=user` 下 34 个用例（含 PA2 的 hello、print-FLOAT 等）全部 PASS，确认 sreg/cache 改造没有破坏 PA2 基线。

### Step 8 手工验证（可选但推荐）

```text
(nemu) c                     # 运行结束后
(nemu) x 4 100000            # 查看内核入口，应能看到 0f 01 15 48 ...（lgdt）
(nemu) info r                # 寄存器
(nemu) bt                    # 内核模式下走用户程序栈帧
```

---

## 5. 易错点小结

1. **lgdt/ljmp 等二字节指令的 eip 基准**：`_2byte_esc` 已把 eip 推到第二个操作码字节，处理器内部偏移与返回长度都要以它为基准。
2. **CS 只能 far jump 改变**，`mov` 到 CS 在真机上会 #GP，实现时可以直接 Assert 拦截。
3. **默认段规则**容易想当然：不是"所有指令都 DS"，取指是 CS、栈操作是 SS、ESP/EBP 基址的访存也是 SS。
4. **描述符 limit 的 G 位换算**：`G=1` 时 limit 左移 12 位再补 0xfff，否则 kernel 的 4GB 段会算成 1MB。
5. **MODE 切换后必须 `make clean-testcase`**：user/kernel 两种模式测试用例链接地址不同（0x100000 附近 vs 0x800000），混用旧产物会神秘崩溃。
6. **cache 的跨块读写**要拆分拼接，len 最大 4 且块对齐 64B，最多跨两块。
7. **restart() 时清 cache 有效位**，否则第二次运行会读到上一次的旧数据。
8. **写策略选 write-through**：PA3 只要求功能正确，write-back 引入的脏位与回写时机是 PA4 之后的自找麻烦。

---

## 6. 收获

- 彻底打通了"逻辑地址 → 线性地址 → 物理地址 → cache → DRAM"的完整链路，对 x86 保护模式开机流程（lgdt → CR0.PE → far jmp → 重装段寄存器）有了代码级理解。
- 理解了组相联 cache 的地址划分、命中/缺失与写策略，以及它与 DRAM row buffer 模拟的叠加关系。
- 调试 lgdt 的经历再次验证："机器永远是对的"——反汇编、日志、指令编码三方对照才是定位框架类 bug 的正道。
