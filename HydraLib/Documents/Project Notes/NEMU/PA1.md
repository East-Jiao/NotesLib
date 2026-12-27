# PA1 开天辟地的篇章 — 知识点与完成教程

> 框架：NEMU2021（TJU ICS 课程版）
> PA1 的主题是**简单调试器**：先看懂 NEMU 的执行框架，恢复客户 CPU 的寄存器结构体，再实现 si/info/x 三条命令，最后完成表达式求值（p）与监视点（w/d）。
> PA1 完成后，NEMU 就是一个能单步、查寄存器、扫内存、求值、设监视点的"迷你 GDB"。

---

## 1. 先理解 NEMU 是什么

NEMU 用一个普通 C 程序模拟一台 x86 计算机。三层循环结构：

```
sdb_mainLoop()        监视器：等用户输入命令（si/x/p/w/c/q）
   └─ cpu_exec(n)     CPU：循环取指 → 译码 → 执行，每条指令后检查监视点
        └─ exec(eip)  取指译码执行：opcode_table[opcode](eip)
```

- `nemu/src/monitor/cpu-exec.c`：`cpu_exec()`，一条指令一条指令地推进 `cpu.eip`；
- `nemu/src/cpu/exec/exec.c`：一张 256 项的 opcode 分发表，每项是一个 `make_helper` 生成的处理函数；
- `nemu/src/monitor/debug/ui.c`：命令表 `cmd_table`，用户命令到处理函数的映射。

PA1 不要求实现任何指令，`nemu_trap`（编码 0xd6）就是指令集的全部——客户程序执行它时，NEMU 根据 eax 的值报告 `HIT GOOD/BAD TRAP` 并停下。

---

## 2. 知识点一：用 union 重组织寄存器结构体

### 2.1 i386 寄存器编码方案

8 个 32 位通用寄存器并不是"8 个平级变量"：16 位寄存器是 32 位寄存器的低 16 位（`ax` ⊂ `eax`），而 8 位寄存器有两类——低 8 位（`al` ⊂ `ax`）和**高 8 位**（`ah` = `ax` 的 8~15 位）。并且它们在指令编码中的编号是固定的：

```
编号:      0      1      2      3      4      5      6      7
32位:     eax    ecx    edx    ebx    esp    ebp    esi    edi
16位:      ax     cx     dx     bx     sp     bp     si     di
 8位:      al     cl     dl     bl     ah     ch     dh     bh
```

### 2.2 嵌套 union 实现

框架在 `nemu/include/cpu/reg.h` 留了一个 TODO：把 `CPU_state` 的 gpr 区改成"编号访问任意宽度"的形式。核心技巧是 **union 嵌套 union + 匿名 struct**：

```c
typedef struct {
	union {
		union {
			uint32_t _32;
			uint16_t _16;
			uint8_t  _8[2];
		} gpr[8];

		/* Do NOT change the order of the GPRs' definitions. */
		struct {
			uint32_t eax, ecx, edx, ebx, esp, ebp, esi, edi;
		};
	};

	swaddr_t eip;
	/* eflags ... */
} CPU_state;
```

- `cpu.gpr[3]._16` 就是 `bx`，`cpu.gpr[1]._8[1]` 就是 `ch`；
- 外层 union 让"按下标访问"和"按名字访问"指向同一片内存；
- 内层 `_8[2]` 用数组下标表达"低/高字节"，正好符合编号 `0~3` 是低字节、`4~7` 是高字节的编码（`index >> 2` 选高低、`index & 0x3` 选寄存器）。

再配三个访问宏（含越界断言）：

```c
#define reg_l(index) (cpu.gpr[check_reg_index(index)]._32)
#define reg_w(index) (cpu.gpr[check_reg_index(index)]._16)
#define reg_b(index) (cpu.gpr[check_reg_index(index) & 0x3]._8[index >> 2])
```

框架自带的 `reg_test()` 会随机赋值后交叉验证三种宽度，改完后跑一次它就能确认布局正确。

---

## 3. 知识点二：简单调试器的三条命令

### 3.1 命令框架

`ui.c` 里所有命令都是同一个形状：

```c
static int cmd_si(char *args) { ... }   /* args 是命令后的剩余字符串 */
```

注册进 `cmd_table` 后，主循环 strtok 出命令名、查找、调用，并把剩余部分作为 `args` 传入。解析 `args` 的常用写法：

```c
char *arg = strtok(NULL, " ");      /* 继续切同一字符串的下一 token */
if (arg == NULL) { /* 无参数的默认行为 */ }
int n = strtol(arg, NULL, 10);      /* 字符串转数字，失败可得 0/1 */
```

### 3.2 si — 单步执行

```c
cpu_exec(n);        /* n 为步数；缺省为 1；'-1' 表示一直执行 */
```

要处理三种输入：`si`（默认 1）、`si N`（N 步）、非法参数（报 usage）。

### 3.3 info r — 打印寄存器

遍历 8 个 gpr 用 `regsl/regsw/regsb`（框架提供的名字表）打印 32 位值：

```c
for (i = R_EAX; i <= R_EDI; i ++) {
	printf("%-6s 0x%08x\n", regsl[i], reg_l(i));
}
printf("$eip  0x%08x\n", cpu.eip);
```

`info` 是带子命令的命令（`info r` / `info w`），需要再 strtok 一层。

### 3.4 x N addr — 扫描内存

从物理地址 addr 开始连续打印 N 个 4 字节：

```c
uint32_t addr_n = strtoul(addr, NULL, 16);   /* 传进来的地址是十六进制 */
for (i = 0; i < n; i++) {
	uint32_t bts = swaddr_read(addr_n + i * 4, 4, SREG_DS);
	printf("0x%08x", bts);
}
```

（PA1 阶段 `swaddr_read` 还没有 sreg 参数，PA3 才加上，原理见 PA3.md。）

---

## 4. 知识点三：表达式求值（PA1 的重头戏）

`p` 命令要把 `"4 + 2 * ( 5 - -3 ) == 20"` 这类表达式算出值。框架分两层：

### 4.1 词法分析：正则表达式分词

`expr.c` 用 POSIX regex（`regcomp/regexec`）把字符串切成 token：

```c
static struct {
	const char *regex;
	int type;
} rules[] = {
	{" +",  TK_NOTYPE},   /* 空格 */
	{"\\+", '+'},
	{"==",  TK_EQ},
	{"[0-9]+", TK_NUM},   /* 十进制 */
	{"0[xX][0-9a-fA-F]+", TK_HEX},
	{"\\$[a-zA-Z]+", TK_REG},
	/* - * / ( ) && || ! != 等 */
};
```

流程：`init_regex()` 预编译全部规则 → `make_token()` 从左到右逐位置尝试匹配，命中最长/最先的规则生成 `Token {type, str, priority}` 存进 `tokens[32]`，全部规则都不匹配则词法错误。空格 token 直接丢弃。

### 4.2 语法分析：分治求值

核心函数 `eval(l, r)`：只处理"一个 token 序列"的表达式，返回其值。分四种情况：

1. `tokens[l] == '(' && tokens[r] == ')'` 且这对括号**真正配对外包**（要用一个深度计数器在中间找 `depth` 降到 0 的位置，防止 `(1) + (2)` 误判）→ 去掉括号求 `eval(l+1, r-1)`；
2. 单个 token（数字/寄存器）→ 直接返回值；
3. **找主运算符（dominant operator）**：扫描 `l..r`，在**括号外**找**优先级最低、位置最靠后**的运算符——它就是最后一步计算的运算符。扫描规则：
   - 跟踪括号深度 `depth`，括号内的一律跳过；
   - 同优先级取**最右**的（保证 `10 - 4 - 3` 被切成 `10 - (4 - 3 之外)`，即左结合）；
   - 注意 `-` 有二义性：出现在表达式开头或运算符后面的 `-` 是单目负号，不能当主运算符；
4. 找不到主运算符 → 表达式非法（bad expression）。

找到主运算符后递归：

```c
uint32_t val1 = eval(l, op_idx - 1);
uint32_t val2 = eval(op_idx + 1, r);
switch (op_type) { case '+': return val1 + val2; ... }
```

单目运算符（负号、`!`、解引用 `*`）没有右操作数，直接对右边 `eval(op_idx+1, r)` 做一元处理；解引用 `*addr` 调 `swaddr_read(addr, 4, SREG_DS)` 读内存。

### 4.3 短路求值与错误传播

`eval` 带 `bool *suc` 出参：任何一层发现非法就置 `*suc = false` 并快速返回 0，外层 `cmd_p` 检查后报错，而不是用 assert 硬崩。

---

## 5. 知识点四：监视点

### 5.1 结构：对象池 + 双向管理

监视点数量不定但不能 malloc 到天边，框架用**对象池**：`watchpoint.c` 里预分配 `static WP wp_pool[NR_WP]`（32 个），初始化时串成空闲链表 `free_`；使用中的串成 `head` 链。

```c
typedef struct watchpoint {
	int NO;
	struct watchpoint *next;
	char expr[64];        /* 记录表达式文本，每次重新求值 */
	uint32_t last_val;    /* 上一次的值 */
	bool used;
} WP;
```

- `new_wp()`：从 `free_` 摘一个结点挂到 `head`，记录表达式；
- `free_wp()`：从 `head` 摘除、归还 `free_`；
- `w EXPR` 调 `new_wp()`，`d N` 按编号调 `free_wp()`；池满/编号不存在要报错。

### 5.2 触发时机：每条指令后检查

`cpu_exec()` 每执行一条指令都调用 `check_watchpoint()`：

```c
for (p = head; p != NULL; p = p->next) {
	bool suc = true;
	uint32_t val = eval_expr(p->expr, &suc);
	if (suc && val != p->last_val) {
		printf("Watchpoint %d: %s\n  old = 0x%08x\n  new = 0x%08x\n",
				p->NO, p->expr, p->last_val, val);
		p->last_val = val;
		nemu_state = STOP;      /* 让 cpu_exec 停下 */
	}
}
```

要点：每次**重新求值**而不是缓存指针（变量会被释放/复用）；变化后更新 `last_val`，否则每条指令都会重复触发；停止要用 `nemu_state = STOP` 让 CPU 循环自然退出。

---

## 6. 完成过程教程（实际操作顺序）

### Step 1 恢复寄存器结构体（PA1-1）

改 `nemu/include/cpu/reg.h`：把 gpr 区改成 2.2 节的嵌套 union。验证：临时在 `nemu-main.c` 调 `reg_test()`，输出无 assert 即通过（可加 `assert(offsetof(CPU_state, ebp) == 20)` 类检查确认内存布局）。

### Step 2 si / info r / x（PA1-1）

在 `nemu/src/monitor/debug/ui.c` 实现 `cmd_si / cmd_info / cmd_x` 并注册进 `cmd_table`。测试：

```text
(nemu) si 3          # 单步 3 次
(nemu) info r        # 8 个通用寄存器 + eip
(nemu) x 4 100000    # 打印 0x100000 起的 4 个字
```

### Step 3 表达式求值（p）

1. `init_regex()` 已由框架调用，按 4.1 节补全 `rules[]`（注意转义）；
2. 实现 `make_token()`：主循环里用 `regexec` 的 `pmatch.rm_so == 0` 保证从当前位置匹配；
3. 实现 `eval(l, r, &suc)`：括号匹配检查 → 单 token → 找主运算符 → 递归；
4. `cmd_p` 里 `strtol` 解析数字、寄存器 token 在求值时按名字查 `regsl/regsw/regsb`。

自测样例（记下来逐条过）：

```text
p 1 + 2 * 3              → 7
p ( 2 + 3 ) * 4          → 20
p 0x10 + 1               → 17
p $eax + 1               → eax+1
p - 5 + 2                → -3
p !( 1 == 2 )            → 1
p 4 + 3 * ( 2 - 1 ) / 5  → 4   （注意整数除法）
```

### Step 4 监视点（w / d）

按第 5 节实现 `watchpoint.c` 的 `new_wp/free_wp/set_watchpoint/delete_watchpoint/check_watchpoint`，并把 `check_watchpoint()` 接到 `cpu_exec()` 每条指令之后（框架已留 TODO）。测试：

```text
(nemu) w $eax == 0        # 实现为对表达式值变化即停的版本时：w $eax
(nemu) c
Watchpoint 0: $eax
  old = 0x00000000
  new = 0x00000007
(nemu) info w
(nemu) d 0
```

### Step 5 回归

```bash
make nemu && make run     # 默认以 obj/testcase/mov-c 为客户程序
```

配合 `si/x/p/w` 走一遍冒烟流程即可提交（框架在 `make nemu/run` 时自动 git commit）。

---

## 7. 易错点小结

1. **reg_b 的高 8 位**：`ah/ch/dh/bh` 是编号 4~7，取值时 `& 0x3` 后还要 `>> 2` 选高字节，漏掉会拿成低字节。
2. **括号配对判断**：`(1) + (2)` 首尾都是括号但不能整体去括号，必须用深度计数确认是"一对"。
3. **主运算符取同优先级最右**：否则减法/除法会变成右结合，`10 - 4 - 3` 算成 `9`。
4. **单目负号 vs 二目减**：token 相同，靠"前一个 token 是运算符/左括号/开头"区分。
5. **x 命令的地址是十六进制**，`strtoul` 别漏 `16` 基。
6. **监视点触发后要更新 last_val**，并确保每次求值失败（`suc == false`）时不要误报。
7. **POSIX regex 的贪婪匹配**：规则顺序会影响 `==` 被 `=` 吃掉的情况，把更长的模式放前面（`==` 在 `=` 之前）。
8. **未匹配任何规则要报词法错误**，直接 assert 会让 NEMU 崩掉而不是优雅提示。

---

## 8. 收获

- 把一个 union 嵌套玩明白了：同一片内存按三种宽度访问，正是 C 语言系统编程的精髓，也为 PA2 的指令编码/解码打下基础。
- 写完分治求值器，理解了"文法优先级"如何映射成"主运算符选择"，以及错误传播 `suc` 出参比 assert 更适合解析器。
- 监视点是第一次写"事件驱动"的调试功能：对象池管资源、每步检查、状态更新，这个小模型在 PA2 的 watchpoint 断点、PA3 的调试里一直被复用。
