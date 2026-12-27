# PA4 中断与IO — 知识点与完成教程

> 对应讲义：`PA4-中断与IO.pdf`
> 框架：NEMU2021（TJU ICS 课程版），在 PA3（分段+cache）基础上继续
> PA4 分为两大块：**异常与中断**（IA32_INTR）和 **输入输出**（HAS_DEVICE），两者合起来让 NEMU 从"跑批处理程序的裸机"变成"能响应时钟、键盘，能通过系统调用输出的完整计算机"。

---

## 1. PA4 做了什么

完成后的完整链路有三条，都值得背下来：

**系统调用链（Hello, world 是怎么打印出来的）**

```
hello.c 调 printf() → uclibc 把它变成 write() 系统调用
    → int $0x80                       （用户程序主动陷入，%eax=4=SYS_write，%ebx/%ecx/%edx=fd/buf/len）
    → NEMU raise_intr()               （压入 EFLAGS/CS/EIP，查 IDT[0x80]，跳到 vecsys）
    → do_irq.S: vecsys → asm_do_irq   （pushal 保存全部寄存器，构造 TrapFrame）
    → irq_handle(tf)                  （tf->irq == 0x80 → do_syscall(tf)）
    → do_syscall(): SYS_write         （fd 是 1/2 时逐字符 serial_printc）
    → serial_printc → out/in 指令     （查串口 LSR，往 0x3F8 写字节）
    → NEMU 串口设备 → 宿主 stdout     （屏幕上出现 "Hello, world!"）
    → asm_do_irq 的 iret              （弹出 EIP/CS/EFLAGS，回到用户程序，返回值在 %eax）
```

**时钟中断链（周期性事件）**

```
宿主 setitimer 每 10ms 发 SIGVTALRM → sdl.c 的 timer_sig_handler
    → timer_intr() → i8259_raise_intr(0)     （PIC 置 IRR，cpu.INTR = true）
    → cpu_exec() 每执行完一条指令检查：cpu.INTR && cpu.eflags.IF
    → raise_intr(32, ...) → IDT[32] = irq0 → asm_do_irq → irq_handle（空处理器链，直接 iret）
```

**键盘中断链**：SDL 键盘事件 → `keyboard_intr(scancode)` → 写 i8042 数据端口（0x60）→ `i8259_raise_intr(1)` → 同上走 IRQ1 路径。

---

## 2. 知识点

### 2.1 异常与中断的统一模型

x86 把"程序主动陷入（int）、CPU 异常（除 0、缺页等）、外部设备中断（时钟、键盘）"统一成**向量（vector）**机制：每个向量对应 IDT 里一个门描述符，CPU 响应时做同一套"保存现场 → 查表 → 跳转"动作。三类事件的差别只在**向量号**和**由谁触发**：

| 类型 | 例子 | 向量号 |
|------|------|--------|
| CPU 异常 | 除 0、无效操作码 | 0~31 |
| int 指令（系统调用） | `int $0x80` | 任意（Linux 用 0x80） |
| 外部中断 | 时钟 IRQ0、键盘 IRQ1、IDE IRQ14 | 32~47（= 0x20 + IRQ 号，由 i8259 映射） |

### 2.2 IDT 与门描述符

**IDT（Interrupt Descriptor Table）** 由 **IDTR**（2 字节 limit + 4 字节 base）定位。每个门描述符 8 字节（框架 `lib-common/x86-inc/mmu.h` 的 `GateDesc`）：

```
字节 0-1   offset 低 16 位（处理函数地址低半）
字节 2-3   selector（目标段选择子）
字节 4     pad0
字节 5     type(4位：0xE=中断门 0xF=陷阱门) | system | DPL(2位) | present
字节 6-7   offset 高 16 位
```

中断门与陷阱门的唯一区别：**进入中断门会自动清 IF**（关中断），陷阱门不清。kernel 的 `idt.c` 给 CPU 异常和系统调用配的是陷阱门（set_trap），给硬件中断配的是中断门（set_intr）——语义完全正确。

### 2.3 中断响应的 7 步（讲义原文归纳）

1. 依次压入 EFLAGS、CS、EIP（保存被中断程序的现场）；
2. 从 IDTR 取出 IDT 地址；
3. 用向量号 × 8 定位门描述符；
4. 把描述符里的 selector 装入 CS（重新查 GDT 填隐藏部分）；
5. 把 offset 装入 EIP；
6. （中断门再清 IF）；
7. 开始执行处理函数。

这就是 `raise_intr()` 的全部逻辑（`nemu/src/cpu/intr.c`）。对应的恢复指令 **iret** 反向弹出 EIP、CS、EFLAGS。注意本框架的 eip 补偿约定：helper 返回的长度会被 `cpu_exec` 加回 `cpu.eip`，所以 `raise_intr(NO, eip, len)` 内部保存返回地址 `eip + len`、并设 `cpu.eip = 目标 - len`；`int` 的 helper 传 `len=2`，`cpu_exec` 的 INTR 投递路径传 `len=0`。

### 2.4 IF 标志与 cli/sti

EFLAGS 的 **IF（Interrupt Flag）** 决定 CPU 是否响应**外部中断**（INTR 引脚）：`cli` 清 0 屏蔽，`sti` 置 1 开放。它不影响 int 指令和 CPU 异常——这两类是"同步的"，程序自己要求的事件不能被屏蔽。kernel 在 `init_cond` 里初始化完所有设备后才 `sti()`，防止初始化过程中被打断；`do_syscall` 注册中断处理器时也用 `cli/sti` 保护。

### 2.5 i8259 可编程中断控制器

CPU 只有一个 INTR 引脚，外设却有很多——i8259 PIC 是"中断的多路选择器"：

- 15 个 IRQ 输入（主片 0~7 + 从片 8~15，主片 IRQ2 做级联通道）；
- 三个关键寄存器：**IRR**（已收到但未处理）、**ISR**（正在服务）、**IMR**（屏蔽位图）；
- 收到中断 → 拉高 CPU 的 INTR 引脚；CPU 若 IF=1，通过数据总线读取 PIC 给出的**向量号**（IRQ 号 + 编程时设置的基址 32）；
- 框架里 `i8259_raise_intr(n)` 由设备调用（置 IRR、算最高优先级、设 `cpu.INTR`），`i8259_query_intr()/i8259_ack_intr()` 由 CPU 侧调用（取向量号、清 IRR）；
- `do_i8259()` 用一张 ffo 表（find first one）在 `IRR & ~IMR` 里找最高优先级未屏蔽 IRQ——注意数字越小优先级越高，所以时钟 IRQ0 天生最快。

`CPU_state` 里为此新增的 `bool INTR` 就是 CPU 的 INTR 引脚：它和 IF 是两根不同的"线"，INTR 是设备→CPU 的请求，IF 是 CPU 内部的开关。

### 2.6 陷阱帧 TrapFrame（PA4 的第二个坑点）

`do_irq.S` 里每个入口先 `pushl $error_code; pushl $irq`，再 `pushal`（依次压 EAX/ECX/EDX/EBX/原ESP/EBP/ESI/EDI），最后 `pushl %esp` 把栈顶当参数传给 C 函数 `irq_handle(TrapFrame *tf)`。因此 `TrapFrame` 必须严格按**内存低地址→高地址**的顺序定义：

```c
typedef struct TrapFrame {
	uint32_t edi, esi, ebp, old_esp, ebx, edx, ecx, eax;
	int32_t irq;
	uint32_t error_code, eip, cs, eflags;
} TrapFrame;
```

推导方法：`pushal` 后栈顶是**最后压的 EDI**，往下依次是 ESI、EBP、原ESP（pushal 特有的第 4 个槽）、EBX、EDX、ECX、EAX（最先压，在最下方）；再往下是入口 stub 压的 irq、error_code，最下面是 CPU 硬件压的 EIP、CS、EFLAGS。`tf` 指向 `pushl %esp` 存的值，正好是 EDI 槽的地址。**字段顺序错一个，系统调用的参数就全部对不上号。**

### 2.7 系统调用约定（i386 Linux ABI）

用户态把系统调用号放 `%eax`，参数依次放 `%ebx、%ecx、%edx`，执行 `int $0x80`；内核把返回值放回 `%eax`。`TrapFrame` 里 `tf->eax` 就是系统调用号——因为 `pushal` 把用户程序的寄存器全存进了帧里，内核直接读写帧就能收参/回值，`iret` 后用户程序的 `%eax` 自然变成返回值。

PA4 实现两个系统调用：

- **SYS_write(4)**：`fd=1/2`（stdout/stderr）时把 `buf` 的 `len` 个字符经 `serial_printc` 输出，返回 `len`；其他 fd 返回 -1；
- **SYS_brk(45)**：框架已提供（`mm_brk`），uclibc 的 malloc 靠它扩展堆。

### 2.8 I/O 两种编址

**端口映射 I/O（port-mapped I/O）**：设备寄存器占用独立的 16 位端口地址空间，CPU 用专门的 `in`/`out` 指令访问。PA4 需要实现 8 条：

| 编码 | 指令 | 编码 | 指令 |
|------|------|------|------|
| E4 | in al, imm8 | EC | in al, dx |
| E5 | in eAX, imm8 | ED | in eAX, dx |
| E6 | out imm8, al | EE | out dx, al |
| E7 | out imm8, eAX | EF | out dx, eAX |

框架的 `port-io.c` 已实现端口空间（64KB `pio_space` + `add_pio_map` 注册回调），指令实现只需调 `pio_read/pio_write`。kernel 的 `serial_printc` 会先 `in` 查 LSR（0x3FD）再 `out` 数据（0x3F8），i8259 初始化也全靠 `out`——所以 in/out 是设备能工作的前提。

**内存映射 I/O（memory-mapped I/O）**：设备内存直接占物理地址空间（VGA framebuffer 占 `[0xa0000, 0xc0000)`），CPU 用普通 mov 访问。NEMU 的 `hwaddr_read/hwaddr_write` 加一个 `is_mmio(addr)` 判断：命中 mmio 就走 `mmio_read/mmio_write`（框架已实现，含回调），否则走 cache→DRAM。mmio 一定**绕过 cache**——设备状态会自己变化，缓存副本会读到陈旧数据（这正是"uncachable"的含义）。

### 2.9 设备的时间视角

- **时钟**：NEMU 用宿主的 `setitimer(ITIMER_VIRTUAL)` + `SIGVTALRM` 模拟 100Hz 时钟，信号处理器里调 `timer_intr()` 拉起 IRQ0；
- **键盘**：`device_update()`（`cpu_exec` 每条指令后调用）里 `SDL_PollEvent` 取键盘事件，有按键就 `keyboard_intr()` 拉起 IRQ1，键值放 i8042 的 0x60 端口；
- 程序视角下这些都是异步事件，但 NEMU 里它们都只在指令边界生效（投递发生在一条指令完整执行完之后），天然保证一致性。

---

## 3. 完成过程教程（实际操作顺序）

### Step 0 分支与开关

```bash
git checkout master && git merge pa3 && git checkout -b pa4   # 讲义要求
# kernel/include/common.h: 打开 IA32_INTR 与 HAS_DEVICE
# nemu/include/common.h:   打开 HAS_DEVICE
# nemu/Makefile.part:      nemu_LDFLAGS 加 -lSDL（SDL 设备要链接）
```

### Step 1 CPU 状态与 IDTR

`nemu/include/cpu/reg.h`：`CPU_state` 增加 `idtr`（与 gdtr 同构：base + limit）和 `bool INTR`。加完后按框架 TODO 把 `nemu/src/device/i8259.c` 里两处 `// cpu.INTR = ...;` 解开注释、删掉对应的 `panic` 守卫行——这是 i8259 能"举手"的前提。

### Step 2 raise_intr（中断机制的心脏）

新建 `nemu/src/cpu/intr.c`（声明放 `cpu/helper.h`），按 2.3 节的 7 步实现。两个 Assert 别省：向量超出 `idtr.limit`、门描述符 present=0，都说明"没有操作系统处理这个向量"，报错比静默跑飞好得多。

### Step 3 四组指令

- `misc.c`：`int imm8`（0xCD，调 raise_intr，len=2）、`iret`（0xCF，弹 EIP/CS/EFLAGS，CS 要用 `load_sreg` 重载隐藏部分）；
- `push.c`/`pop.c`：`pusha`/`popa`（0x60/0x61，8 个寄存器 + 原ESP 槽，push 时 ESP 存"递减前"的值，pop 时跳过 ESP 槽）；
- `system.c`：`lidt`（0F 01 /3，与 lgdt 完全对称，注意 `_2byte_esc` 分派后 eip 指向第二操作码字节——PA3 的老坑）；8 条 in/out（调 `pio_read/pio_write`）；
- `exec.c` 三张表接线：0x60/0x61、0xCD/0xCF、0xE4~0xE7、0xEC~0xEF、group7 /3。

### Step 4 设备接入 NEMU

- `memory.c` 的 `hwaddr_read/hwaddr_write` 加 `is_mmio` 分支（mmio 绕过 cache）；
- `cpu-exec.c` 在 `device_update()` 之后加 INTR 投递：

```c
if(cpu.idtr.limit != 0 && cpu.INTR && cpu.eflags.IF) {
	uint8_t intr_NO = i8259_query_intr();
	i8259_ack_intr();
	raise_intr(intr_NO, cpu.eip, 0);
}
```

**`cpu.idtr.limit != 0` 这个条件是调试中补上的**：`make test` 的用户模式没有 OS、没人 lidt，时钟中断照发不误，投递会掉进无 IDT 的深渊。门控之后，没开中断机制的环境里中断只会"挂着"不被投递，行为与 PA2 完全一致；
- `monitor.c` 的 `restart()` 末尾加 `init_device()`（串口/时钟/VGA/i8042/IDE 一次注册齐）。

### Step 5 内核侧

- `kernel/include/irq.h`：按 2.6 节重排 TrapFrame（先按 do_irq.S 推导，再和 `pushal` 顺序逐项核对）；
- `kernel/src/irq/irq_handle.c`：删掉框架的 panic 守卫行；
- `kernel/src/syscall/do_syscall.c`：加 `SYS_write` 分支（fd 1/2 → 逐字符 `serial_printc`，返回 len；其他 fd 返回 -1）；
- `kernel/src/elf/elf.c`：框架在 `HAS_DEVICE` 下没有声明 `ramdisk_read` 但代码仍在用，把声明移到条件编译外。

### Step 6 编译与测试

```bash
make nemu                                  # NEMU + 设备（SDL）
make clean-kernel clean-testcase
make MODE=kernel kernel testcase           # 中断+设备全开的内核与用例

# hello-inline-asm：直接 int $0x80
printf 'c\nq\n' | SDL_VIDEODRIVER=dummy ./obj/nemu/nemu obj/testcase/hello-inline-asm
# 期望：串口输出 "Hello, world!"，随后 HIT GOOD TRAP

# hello：printf → uclibc → SYS_write，还顺带走 SYS_brk
printf 'c\nq\n' | SDL_VIDEODRIVER=dummy ./obj/nemu/nemu obj/testcase/hello
# 期望：输出 "Hello world!\n1 + 1 = 2\n"

# 回归：
make clean-testcase && make test           # user 模式 34 个 PASS
```

无显示环境（如纯容器/SSH）运行时设置 `SDL_VIDEODRIVER=dummy`，SDL 会用哑显示驱动初始化；WSLg 环境下可以不设，还能看到 NEMU 的窗口和键盘输入。

### Step 7 验证时钟中断确实在投递

时钟中断的内核处理器链是空的，程序行为看不出变化，但可以实证：跑一个较长的用例（如 bubble-sort），在 `log.txt` 里搜 `asm_do_irq`（`nm obj/kernel/kernel | grep asm_do_irq` 拿地址），能看到它连同 `irq0` 入口一起被完整执行了若干次（本仓库实测 8 次），说明"信号 → i8259 → INTR → IF → IDT → trap frame → iret"整条链是通的。

---

## 4. 实测结果

| 项目 | 结果 |
|------|------|
| hello-inline-asm（int 0x80 → SYS_write） | 串口输出 "Hello, world!"，GOOD TRAP |
| hello（printf → uclibc → SYS_write/SYS_brk） | 输出 "Hello world!\n1 + 1 = 2"，GOOD TRAP |
| 时钟中断 | bubble-sort 运行期间 irq0 → asm_do_irq 完整执行 8 次 |
| 30 个 PA3 测试用例（kernel 模式，中断+设备全开） | 全部 GOOD TRAP |
| user 模式 `make test`（PA2 基线） | 34 个 PASS |

两处"看起来像失败但其实不是回归"的说明：

- **print-FLOAT**：uclibc 的 printf 内部使用了 x87 FPU 指令（`fldl/fstpl`），本框架自始至终未实现 FPU，PA2/PA3 时代单独运行它同样 abort，不属于 PA4 范围；
- **user 模式下 hello/hello-inline-asm 单独运行**：它们发出的 `int $0x80` 在无 OS 的用户模式无人处理（PA3 时代是掉进 `inv` 报 invalid opcode，PA4 起是更清晰的 `unhandled vector 128`），语义等价；`make test` 流程不受影响。

---

## 5. 易错点小结

1. **TrapFrame 字段顺序**必须照 `pushal` + 入口 stub + CPU 硬件压栈的逆序排，错一个字段系统调用参数就全错，而且症状是"输出乱码/参数怪异"而非崩溃。
2. **raise_intr 的 eip 补偿**：`cpu_exec` 会把 helper 返回长度加回 eip，中断入口要设 `目标 - len`；从 cpu_exec 投递时 len=0、从 int 指令进来时 len=2，同一个函数两种约定，参数别写死。
3. **CS 不只是换值**：iret/int 门装载 CS 后要 `load_sreg` 重查 GDT 刷新隐藏部分，否则 base 还是旧的。
4. **INTR 和 IF 是两回事**：i8259 只负责把 INTR 拉高，投不投由 IF 决定；投递完记得 `i8259_ack_intr()` 清 IRR，否则同一中断会反复投递。
5. **无 IDT 的环境不能投递中断**：用户模式（没人 lidt）必须门控，否则时钟一跳全部测试崩在 raise_intr。
6. **iret 弹 CS/EFLAGS 的顺序**：与压栈相反是 EIP → CS → EFLAGS，弹 EFLAGS 时 IF 自然恢复。
7. **pusha 的 ESP 槽**存的是递减前的值；popa 要跳过 ESP 槽不覆盖。
8. **lidt/lgdt 的 eip 基准**：二字节指令经 `_2byte_esc` 分派后 eip 指向第二操作码字节，ModR/M 在 `eip+1`（PA3 的老坑重演）。
9. **mmio 不走 cache**：VGA 显存如果被缓存，画面更新会读到陈旧数据。
10. **SDL 无显示环境**要设 `SDL_VIDEODRIVER=dummy`，否则 `SDL_Init` 直接 Assert。
11. **MODE 切换后必须 `make clean-testcase`**：user/kernel 两种链接地址不通用（PA3 的老坑，kernel 模式产物拿去 user 模式跑会整片 BAD TRAP）。

---

## 6. 收获

- 第一次让"事件"成为系统的第一等公民：中断把"程序流"和"外部世界"缝合起来， TrapFrame/iret 一压一弹之间就是上下文切换的本质雏形——PA4 之后再看操作系统的进程切换、信号、系统调用，全都是这套机制的变奏。
- 系统调用是"用异常实现的函数调用"，约定（寄存器传参）比机制（int 指令）更容易被忽视，也更容易出错。
- I/O 的两种编址、cache 与 mmio 的互斥、设备回调框架，把"计算机如何感知并改变外部世界"这条链路彻底走通了一遍。
- 调试经历了三类经典问题：机制错（投递无 IDT）、环境错（testcase 链接模式、entry 单例）、边界错（FPU 缺失），每一类都需要"先确定预期行为，再比对实际行为"的方法论。
