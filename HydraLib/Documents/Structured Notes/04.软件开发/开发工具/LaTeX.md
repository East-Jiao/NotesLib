基本语法：`\命令[可选参数]{必选参数}`
```LaTeX
//行内公式
$语句$

//独立公式
\[
	语句
\]
或
$$ 语句 $$
```


# 上下标
```LaTeX
//上标
$x^2$     //单个字符
$x^{100}$ //多个字符

//下标
$x_0$     //单个字符
$x_{100}$ //多个字符
```

上下标同时使用：`$x_i^2$`：$x_i^2$

上标撇号可直接用 `'`：`$f'(x)$`：$f'(x)$（等价于 `$f^{\prime}(x)$`：$f^{\prime}(x)$）

# 分式和根式
分式：
```LaTeX
$\frac{分子}{分母}$
```
例如 `$\frac{x-1}{x+1}$`：$\frac{x-1}{x+1}$

根式：
```LaTeX
$\sqrt[根指数]{被开方数}$
```
例如 `$\sqrt[n]{x}$`：$\sqrt[n]{x}$
不填写根指数时默认为开平方

分数大小：`\dfrac` 强制用独立公式的大号样式，`\tfrac` 强制用行内的小号样式
`$\dfrac{x-1}{x+1}$`：$\dfrac{x-1}{x+1}$　　`$\tfrac{x-1}{x+1}$`：$\tfrac{x-1}{x+1}$


# 求和
```LaTeX
$$\sum_{求和下限}^{求和上限} f(i)$$
```
例如 `$$\sum_{i=1}^{n} i^2$$`：$$\sum_{i=1}^{n} i^2$$
如果要在行内公式嵌入，则需要使用`\limits`强制放到符号上下
例如 `$\sum_{i=1}^{n} f(i)$`：$\sum_{i=1}^{n} f(i)$
而 `$\sum\limits_{i=1}^{n} f(i)$`：$\sum\limits_{i=1}^{n} f(i)$

连乘用 `\prod`，用法与 `\sum` 相同：
`$\prod\limits_{i=1}^{n} i = n!$`：$\prod\limits_{i=1}^{n} i = n!$
`\limits` 的反义词是 `\nolimits`（强制把上下限放到右下角）：`$\sum\nolimits_{i=1}^{n} i$`：$\sum\nolimits_{i=1}^{n} i$


# 积分
```LaTeX
\int f(x)dx                       //不定积分
\int_{积分下限}^{积分上限} f(x)dx   //定积分
```
例如
`$\int f(x)dx$`：$\int f(x)dx$
`$\int_{x+1}^{x^2} f(x)dx$`：$\int_{x+1}^{x^2} f(x)dx$

多重积分和曲线、曲面积分：
```LaTeX
\iint  //二重积分
\iiint //三重积分
\oint  //闭合曲线积分
\oiint //闭合曲面积分
```
$\iint$    $\iiint$    $\oint$    $\oiint$    


# 极限
```LaTeX
\lim_{x\to 0}
```
例如： `$\lim\limits_{x\to0}\frac{\sin x}{x}$`：$\lim\limits_{x\to0}\frac{\sin x}{x}$

`$x \to \infty$` 表示趋向无穷：`$\lim\limits_{x\to\infty}\frac{1}{x}=0$`：$\lim\limits_{x\to\infty}\frac{1}{x}=0$


# 符号
|  含义  |   LaTeX   |    效果    |
| :--: | :-------: | :------: |
|  等于  |    `=`    |    =     |
| 不等于  |   `\ne`   |    ≠     |
| 小于等于 |   `\le`   |    ≤     |
| 大于等于 |   `\ge`   |    ≥     |
| 约等于  | `\approx` |    ≈     |
| 恒等于  | `\equiv`  |    ≡     |
|  相似  |  `\sim`   |    ∼     |
|  全等  |  `\cong`  | $\cong$  |
| 不全等  | `\ncong`  | $\ncong$ |
|  正比  | `\propto` |    ∝     |
| 远大于  |   `\gg`   |    ≫     |
| 远小于  |   `\ll`   |    ≪     |
|  加减  |   `\pm`   |    ±     |
|  乘   |  `\times` |    ×     |
|  除   |   `\div`  |    ÷     |
|  点乘  |  `\cdot`  |    ·     |
|  无穷  | `\infty`  | $\infty$ |
|  标次  | `\prime`  | $\prime$ |


# 矩阵

基本结构：`&` 分隔列，`\\` 换行
```LaTeX
\begin{matrix}
	a_{11} & a_{12} & a_{13} \\
	a_{21} & a_{22} & a_{23}
\end{matrix}
```
效果：$\begin{matrix} a_{11} & a_{12} & a_{13} \\ a_{21} & a_{22} & a_{23} \end{matrix}$（`matrix` 不带括号）

把 `matrix` 换成下面的环境名即可获得对应的括号：

|   环境   |   括号   |            效果            |
| :----: | :----: | :----------------------: |
| `matrix` | 无 | $\begin{matrix}1&2\\3&4\end{matrix}$ |
| `pmatrix` | 圆括号 | $\begin{pmatrix}1&2\\3&4\end{pmatrix}$ |
| `bmatrix` | 方括号 | $\begin{bmatrix}1&2\\3&4\end{bmatrix}$ |
| `Bmatrix` | 花括号 | $\begin{Bmatrix}1&2\\3&4\end{Bmatrix}$ |
| `vmatrix` | 单竖线 | $\begin{vmatrix}1&2\\3&4\end{vmatrix}$ |
| `Vmatrix` | 双竖线 | $\begin{Vmatrix}1&2\\3&4\end{Vmatrix}$ |

省略号：`\dots` 横向、`\vdots` 纵向、`\ddots` 斜向
```LaTeX
\begin{bmatrix}
	a_{11} & \dots  & a_{1n} \\
	\vdots & \ddots & \vdots \\
	a_{n1} & \dots  & a_{nn}
\end{bmatrix}
```
效果：$\begin{bmatrix} a_{11} & \dots & a_{1n} \\ \vdots & \ddots & \vdots \\ a_{n1} & \dots & a_{nn} \end{bmatrix}$

自定义括号：用 `\left` 和 `\right` 包裹任意矩阵环境
```LaTeX
\left[ \begin{matrix} 1 & 2 \\ 3 & 4 \end{matrix} \right]
```
效果：$\left[ \begin{matrix} 1 & 2 \\ 3 & 4 \end{matrix} \right]$

增广矩阵：用 `array` 环境的列格式 `{cc|c}` 画竖分隔线
```LaTeX
\left[\begin{array}{cc|c}
	1 & 2 & 3 \\
	4 & 5 & 6
\end{array}\right]
```
效果：$\left[\begin{array}{cc|c} 1 & 2 & 3 \\ 4 & 5 & 6 \end{array}\right]$

矩阵环境需要加载宏包：`\usepackage{amsmath}`


# 环境

环境用 `\begin{环境名} ... \end{环境名}` 成对包裹

### 文档环境（源文件基本框架）
```LaTeX
\documentclass{article}  % 文档类型
\usepackage{amsmath}     % 数学宏包

\begin{document}
	正文内容
\end{document}
```

### 编号公式 `equation`
自动编号；带 `*` 的版本（如 `equation*`）不编号
```LaTeX
\begin{equation}
	E = mc^2
\end{equation}
```

### 多行对齐 `align`
`&` 为对齐点，`\\` 换行；`align*` 不编号
```LaTeX
\begin{align}
	f(x) &= x^2 + 2x + 1 \\
	&= (x+1)^2
\end{align}
```
效果：$$\begin{aligned} f(x) &= x^2 + 2x + 1 \\ &= (x+1)^2 \end{aligned}$$

### 集中多行 `gather`
多行公式居中，不指定对齐点；`gather*` 不编号
```LaTeX
\begin{gather}
	x + y = 3 \\
	2x - y = 1
\end{gather}
```

### 公式内部分行 `split`
`split` 嵌在 `equation` 等环境内部使用，整组只编一个号
```LaTeX
\begin{equation}
\begin{split}
	(a+b)^2 &= a^2 + 2ab + b^2 \\
	&= a^2 + b^2 + 2ab
\end{split}
\end{equation}
```

### 分段函数 `cases`
```LaTeX
f(x) = \begin{cases}
	x^2 & x \ge 0 \\
	-x  & x < 0
\end{cases}
```
效果：$f(x)=\begin{cases} x^2 & x \ge 0 \\ -x & x < 0 \end{cases}$

### 行内对齐块 `aligned`
用法与 `align` 相同，但可以嵌在 `$...$` 内
```LaTeX
$\begin{aligned} x &= 1 \\ y &= 2 \end{aligned}$
```
效果：$\begin{aligned} x &= 1 \\ y &= 2 \end{aligned}$

### 定理类环境
用 `\newtheorem` 自定义，编号自动生成
```LaTeX
\newtheorem{theorem}{定理}
\begin{theorem}
	勾股定理：$a^2 + b^2 = c^2$
\end{theorem}
```


# 离散数学
### 数理逻辑

|  含义   |             命令             |             效果             |
| :---: | :------------------------: | :------------------------: |
|   非   |       `\neg`或`\lnot`       |      $\neg$ 或 $\lnot$      |
|  析取   |       `\vee`或`\lor`        |      $\vee$ 或 $\lor$       |
|  合取   |      `\wedge`或`\land`      |     $\wedge$ 或 $\land$     |
|  异或   |     `\veebar`或`\oplus`     |    $\veebar$ 或 $\oplus$    |
| 条件语句  |    `\rightarrow`或`\to`     |   $\rightarrow$ 或 $\to$    |
| 双条件语句 |     `\leftrightarrow`      |     $\leftrightarrow$      |
|  蕴含   | `\Rightarrow` 或 `\implies` | $\Rightarrow$ 或 $\implies$ |
|  等价   |  `\Leftrightarrow`或`\iff`  | $\Leftrightarrow$ 或 $\iff$ |
|  任意   |         `\forall`          |         $\forall$          |
|  存在   |         `\exists`          |         $\exists$          |
|  因为   |         `\because`         |         $\because$         |
|  所以   |        `\therefore`        |        $\therefore$        |

析取大算子：`$\bigvee_{i=1}^n P_i$`    $\bigvee\limits_{i=1}^n P_i$
合取大算子：`$\bigwedge_{i=1}^n P_i$`    $\bigwedge\limits_{i=1}^n P_i$

### 集合论
|   含义    |     LaTeX      |       效果       |
| :-----: | :------------: | :------------: |
|   属于    |     `\in`      |       ∈        |
|   不属于   |    `\notin`    |       ∉        |
|   子集    |   `\subset`    |       ⊂        |
|   真子集   |  `\subsetneq`  |       ⊊        |
| 子集（可相等） |  `\subseteq`  |       ⊆        |
|   包含    |   `\supset`    |       ⊃        |
| 包含（可相等） |  `\supseteq`  |       ⊇        |
|   并集    |     `\cup`     |       ∪        |
|   交集    |     `\cap`     |       ∩        |
|   差集    |  `\setminus`   |  $\setminus$   |
|   商集    |     `/`      |     $A/R$     |
|   空集    |  `\emptyset`   |       ∅        |
|   全集    |  `\mathbb U`   |       𝕌       |
|   实数集   |  `\mathbb R`   |       ℝ        |
|   整数集   |  `\mathbb Z`   |       ℤ        |
|  自然数集   |  `\mathbb N`   |       ℕ        |
|  复合符号   |    `\circ`     |    $\circ$     |
| 矩阵布尔乘法  |    `\odot`     |    $\odot$     |
| 偏序小于等于  |   `\preceq`    |   $\preceq$    |
| 逆偏序大于等于 |   `\succeq`    |   $\succeq$    |
|   阿列夫   |    `\aleph`    |    $\aleph$    |
|  连续统基数  | `\mathfrak{c}` | $\mathfrak{c}$ |
大算子在对应算子前加big即可

### 代数系统
|     运算符     |    LaTeX    |
| :---------: | :---------: |
| $\triangle$ | `\triangle` |
|  $\nabla$   |  `\nabla`   |
|   $\ast$    |   `\ast`    |
|   $\star$   |   `\star`   |
| $\boxtimes$ | `\boxtimes` |
| $\diamond$  | `\diamond`  |
|   $\bmod$   |   `\bmod`   |
|   $\mid$    |   `\mid`    |


# 希腊字母
| 希腊字母  | 小写         | 大写         | 英文名称    |
| ----- | ---------- | ---------- | ------- |
| α / Α | `\alpha`   | `A`        | Alpha   |
| β / Β | `\beta`    | `B`        | Beta    |
| γ / Γ | `\gamma`   | `\Gamma`   | Gamma   |
| δ / Δ | `\delta`   | `\Delta`   | Delta   |
| ε / Ε | `\epsilon` | `E`        | Epsilon |
| ζ / Ζ | `\zeta`    | `Z`        | Zeta    |
| η / Η | `\eta`     | `H`        | Eta     |
| θ / Θ | `\theta`   | `\Theta`   | Theta   |
| ι / Ι | `\iota`    | `I`        | Iota    |
| κ / Κ | `\kappa`   | `K`        | Kappa   |
| λ / Λ | `\lambda`  | `\Lambda`  | Lambda  |
| μ / Μ | `\mu`      | `M`        | Mu      |
| ν / Ν | `\nu`      | `N`        | Nu      |
| ξ / Ξ | `\xi`      | `\Xi`      | Xi      |
| ο / Ο | `o`        | `O`        | Omicron |
| π / Π | `\pi`      | `\Pi`      | Pi      |
| ρ / Ρ | `\rho`     | `P`        | Rho     |
| σ / Σ | `\sigma`   | `\Sigma`   | Sigma   |
| τ / Τ | `\tau`     | `T`        | Tau     |
| υ / Υ | `\upsilon` | `\Upsilon` | Upsilon |
| φ / Φ | `\phi`     | `\Phi`     | Phi     |
| χ / Χ | `\chi`     | `X`        | Chi     |
| ψ / Ψ | `\psi`     | `\Psi`     | Psi     |
| ω / Ω | `\omega`   | `\Omega`   | Omega   |
并非所有大写希腊字母都有对应LaTeX式，因为长得和英文字母一样就可以直接输入

常用变体：

|希腊字母|LaTeX命令|英文名称|
|---|---|---|
|ε|`\varepsilon`|Variant Epsilon|
|ϑ|`\vartheta`|Variant Theta|
|ϰ|`\varkappa`|Variant Kappa|
|ϖ|`\varpi`|Variant Pi|
|ϱ|`\varrho`|Variant Rho|
|ς|`\varsigma`|Variant Sigma|
|ϕ|`\varphi`|Variant Phi|