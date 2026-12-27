# 基本概念

Grid 是**二维**网格布局，可同时控制行与列，适合整体页面骨架；Flex 是**一维**布局，适合单行/单列的组件内部排列。

```CSS
.box { display: grid; }
.box { display: inline-grid; }
```

- **网格容器**：设置 `display: grid` 的元素
- **网格项目**：容器的直接子元素
- **网格线**：划分网格的线，从 1 开始编号（n 列有 n+1 条列线），是定位项目的依据

# 容器属性

### 定义行列
```CSS
.container {
	display: grid;
	grid-template-columns: 100px 100px 100px;   /* 3 列 */
	grid-template-rows: 100px 200px;            /* 2 行 */
}
```

### repeat() / fr / minmax() / auto-fill
```CSS
/* repeat(次数, 重复值) */
grid-template-columns: repeat(3, 100px);
grid-template-columns: repeat(2, 100px 200px);   /* 重复一组 */

/* fr：剩余空间的份数 */
grid-template-columns: 200px 1fr 2fr;   /* 后两列按 1:2 分剩余空间 */

/* minmax(最小值, 最大值) */
grid-template-columns: 1fr minmax(200px, 1fr);

/* auto-fill：自动填充，常与 minmax 配合做响应式卡片 */
grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
/* 视口能放几列放几列，每列最小 200px，剩余均分 */
```

### gap（间距）
```CSS
gap: 20px;        /* 行列间距 */
gap: 20px 10px;   /* 行间距 列间距 */
```

### 区域命名 grid-template-areas
```CSS
.container {
	display: grid;
	grid-template-areas:
		"header header header"
		"aside  main   main"
		"footer footer footer";
	grid-template-rows: 80px 1fr 60px;
	grid-template-columns: 200px 1fr 1fr;
}
.header { grid-area: header; }
.aside  { grid-area: aside; }
.main   { grid-area: main; }
.footer { grid-area: footer; }
```

### 对齐属性（与 flex 同名同理）
| 属性 | 作用对象 |
|---|---|
| `justify-items` / `align-items` | 所有项目在其格子内的水平/垂直对齐 |
| `place-items: center` | 上述两者的简写，格内居中最常用 |
| `justify-content` / `align-content` | 整个网格在容器内的对齐（网格小于容器时） |
| `justify-self` / `align-self` | 单个项目在格子内的对齐 |

### 自动放置
- `grid-auto-flow: row | column | dense`：自动放置方向，`dense` 回填空隙
- `grid-auto-rows` / `grid-auto-columns`：隐式网格（超出显式定义部分）的轨道尺寸

# 项目属性

### grid-column / grid-row（按网格线定位）
```CSS
.item {
	grid-column: 1 / 3;       /* 从第 1 条列线到第 3 条（占两列） */
	grid-row: 1 / span 2;     /* 从第 1 条行线开始，跨 2 行 */
}
```

### grid-area
指定区域名（配合 `grid-template-areas`），或按线简写：
```CSS
.item { grid-area: 1 / 1 / 3 / 3; }  /* row-start column-start row-end column-end */
```

# 经典布局

### 页面骨架（上中下 + 侧边栏）
见上方 `grid-template-areas` 示例。

### 自适应卡片列表（放不下自动换行）
```CSS
.list {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
	gap: 16px;
}
```

### 快速居中
```CSS
.parent { display: grid; place-items: center; }
```

# Flex vs Grid 选型

| 维度 | Flex | Grid |
|---|---|---|
| 维度 | 一维（行或列） | 二维（行和列同时） |
| 驱动方式 | 内容驱动，内容可撑开布局 | 结构驱动，先划分格子再放内容 |
| 典型场景 | 导航栏、按钮组、卡片内部、单行/单列排列 | 整页骨架、图片墙、仪表盘、栅格系统 |

两者不冲突，常配合使用：Grid 搭页面骨架，Flex 处理骨架内部的对齐与排列。

# 注意事项

- ❌ 认为项目必须显式定位；未指定位置时按 `grid-auto-flow` 自动排列
- ❌ 忽略 `1fr` 的最小尺寸受内容 min-content 影响，可能撑破布局（需要时可写 `minmax(0, 1fr)`）
- ❌ 用 margin 手动拼间距（直接用 `gap`）
- ✅ 需要"内容决定排列"用 flex，需要"结构决定排列"用 grid
