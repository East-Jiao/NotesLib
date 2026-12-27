# 基本概念

Flex（Flexible Box，弹性布局）为盒状模型提供最大的灵活性，任何容器（包括行内元素）都可指定为 Flex 布局。

```CSS
.box { display: flex; }         /* 块级弹性容器 */
.box { display: inline-flex; }  /* 行内弹性容器 */
```

- 容器的直接子元素自动成为**弹性项目（flex item）**，子项上的 `float`、`clear`、`vertical-align` 失效
- 容器存在**主轴**（默认水平向右）和**交叉轴**（默认垂直向下），项目默认沿主轴排列
- 主轴方向由 `flex-direction` 决定，会连带改变 `justify-content` / `align-items` 的作用方向

# 容器属性

### flex-direction（主轴方向）
```CSS
flex-direction: row | row-reverse | column | column-reverse;
```

### flex-wrap（换行）
```CSS
flex-wrap: nowrap | wrap | wrap-reverse;   /* 默认 nowrap：挤压不换行 */
```

### flex-flow
`flex-direction` 与 `flex-wrap` 的简写：`flex-flow: row wrap;`

### justify-content（主轴对齐）
| 值 | 效果 |
|---|---|
| `flex-start` | 起点对齐（默认） |
| `flex-end` | 终点对齐 |
| `center` | 居中 |
| `space-between` | 两端对齐，中间等分 |
| `space-around` | 每项两侧间距相等（中间间距是两端的两倍） |
| `space-evenly` | 所有间距完全相等 |

### align-items（交叉轴对齐，单行）
| 值 | 效果 |
|---|---|
| `stretch` | 默认，未设高度的项目拉伸占满 |
| `flex-start` / `flex-end` | 交叉轴起/终点对齐 |
| `center` | 交叉轴居中 |
| `baseline` | 第一行文字基线对齐 |

### align-content（多行对齐）
多根轴线（`flex-wrap: wrap`）时才生效，取值与 `justify-content` 类似，额外支持 `stretch`。

### gap（项目间距）
```CSS
.box {
	gap: 10px;        /* 行列间距都是 10px */
	gap: 10px 20px;   /* 行间距 10px，列间距 20px */
}
```
比 margin 方案简洁，不会产生首尾多余的间距。

# 项目属性

### order
数值越小越靠前，默认 0，可为负。不改变 DOM 结构即可调整排列顺序。

### flex-grow / flex-shrink / flex-basis
| 属性 | 作用 | 默认值 |
|---|---|---|
| `flex-grow` | 剩余空间的放大比例 | 0（不放大） |
| `flex-shrink` | 空间不足时的缩小比例 | 1（等比缩小） |
| `flex-basis` | 分配空间前项目的主轴基准尺寸 | auto（以 width/height 为准） |

### flex 简写（高频）
```CSS
flex: 1;         /* = 1 1 0%   平分剩余空间，与内容无关 */
flex: auto;      /* = 1 1 auto 按内容占比分配剩余空间 */
flex: none;      /* = 0 0 auto 固定尺寸，不缩不放 */
flex: 0 0 200px; /* 固定 200px 的侧边栏 */
```
`flex: 1` 的 `flex-basis` 为 `0%`，完全忽略内容宽度、按 grow 比例平分，比 `flex: auto` 更适合等分布局。

### align-self
单个项目的交叉轴对齐方式，覆盖容器的 `align-items`，默认 `auto`（继承容器）。

# 经典布局套路

### 水平垂直居中
```CSS
.parent { display: flex; justify-content: center; align-items: center; }
```

### 左侧固定 + 右侧自适应
```CSS
.layout { display: flex; }
.left  { width: 200px; flex-shrink: 0; }   /* 防止被压缩 */
.right { flex: 1; }
```

### 三栏布局（两侧固定，中间自适应）
```CSS
.layout { display: flex; }
.left, .right { width: 200px; flex-shrink: 0; }
.center { flex: 1; }
```

### 顶部/底部固定，中间滚动（App 经典布局）
```CSS
.page { display: flex; flex-direction: column; height: 100vh; }
.header, .footer { flex-shrink: 0; }
.content { flex: 1; overflow-y: auto; }
```

# 注意事项

### 1. flex 子项默认 `min-width: min-content`
长文本或嵌套内容可能把 `flex: 1` 的区域撑开导致溢出，解决办法：
```CSS
.content {
	flex: 1;
	min-width: 0;   /* 允许收缩到内容以下 */
	/* 文本溢出省略再配合：overflow: hidden; text-overflow: ellipsis; white-space: nowrap; */
}
```

### 2. 用 margin: auto 吸收剩余空间
`margin: auto` 在 flex 中会吸收该轴上的全部剩余空间：
```CSS
.item:last-child { margin-left: auto; }  /* 推到最右，常见于导航栏 */
```

### 3. 常见误区
- ❌ 记混 `justify-content`（主轴）与 `align-items`（交叉轴）；`flex-direction: column` 后两者作用方向互换
- ❌ 忘记 flex 子项默认 `flex-shrink: 1`，固定侧边栏被压缩（加 `flex-shrink: 0`）
- ❌ 在 flex 子项上使用 float / clear / vertical-align（失效）
- ❌ 用 `margin-right` 给最后一项留白，与换行冲突（直接用 `gap`）
