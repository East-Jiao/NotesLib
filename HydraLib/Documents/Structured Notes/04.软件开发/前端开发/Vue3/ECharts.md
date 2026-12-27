# 简介

Apache ECharts 是开源的 JS 数据可视化库，支持折线、柱状、饼图、地图、雷达等 20+ 图表类型，配置项驱动（`setOption`），Canvas/SVG 渲染。

```bash
npm install echarts
```

# 引入方式

### 全量引入（开发方便，体积约 1MB）
```JavaScript
import * as echarts from 'echarts'
```

### 按需引入（推荐，生产体积大幅减小）
```JavaScript
// utils/echarts.js —— 只注册用到的能力
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import {
	TitleComponent, TooltipComponent, GridComponent,
	LegendComponent, DataZoomComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([BarChart, LineChart, PieChart, TitleComponent, TooltipComponent,
	GridComponent, LegendComponent, DataZoomComponent, CanvasRenderer])

export default echarts
```
组件中 `import echarts from '@/utils/echarts'`。漏注册会报 `Unknown series type`。

# 基本使用（核心三步）

```JavaScript
import * as echarts from 'echarts'

// 1. 初始化（容器必须有宽度和高度）
const chart = echarts.init(document.getElementById('main'))

// 2. 设置配置项
chart.setOption({
	title: { text: '销量' },
	tooltip: {},
	xAxis: { data: ['衬衫', '羊毛衫', '雪纺衫'] },
	yAxis: {},
	series: [{ name: '销量', type: 'bar', data: [5, 20, 36] }],
})

// 3. 尺寸变化时重绘 / 销毁
window.addEventListener('resize', () => chart.resize())
chart.dispose()
```

# 核心配置项

| 配置 | 作用 | 常用子项 |
|---|---|---|
| `title` | 标题 | text、subtext、left / top |
| `legend` | 图例 | data、orient、bottom |
| `tooltip` | 悬浮提示 | trigger: 'item' / 'axis'、formatter |
| `grid` | 直角坐标系布局 | left / right / top / bottom、containLabel: true |
| `xAxis` / `yAxis` | 坐标轴 | type、data、boundaryGap |
| `series` | 系列列表（数据 + 图表类型） | type、data、name |
| `color` | 全局调色盘 | 颜色数组 |
| `dataZoom` | 区域缩放 | 滑动条 / 内置缩放 |
| `toolbox` | 工具栏 | saveAsImage、dataView |

# 常用图表类型（series.type）

| type | 图表 | 典型用途 |
|---|---|---|
| `line` | 折线图 | 趋势 |
| `bar` | 柱状图 | 对比 |
| `pie` | 饼图 | 占比（`radius: ['40%', '70%']` 环形图） |
| `scatter` | 散点图 | 分布 |
| `radar` | 雷达图 | 多维对比 |
| `map` | 地图 | 地理数据 |
| `gauge` | 仪表盘 | 进度/指标 |
| `candlestick` | K 线 | 金融 |
| `heatmap` | 热力图 | 密度 |

```JavaScript
// 饼图示例
series: [{
	type: 'pie',
	radius: ['40%', '70%'],   // 环形图
	data: [
		{ value: 1048, name: '直接访问' },
		{ value: 735, name: '邮件营销' },
	],
}]
```

# 在 Vue3 中封装图表组件

```Vue
<!-- components/BaseChart.vue -->
<script setup>
import * as echarts from 'echarts'
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'

const props = defineProps({ option: { type: Object, required: true } })

const chartRef = ref(null)   // 容器 ref
let chart = null             // 实例不用 ref 包裹（避免被 Proxy 代理拖慢渲染）

const resize = () => chart?.resize()

onMounted(() => {
	chart = echarts.init(chartRef.value)
	chart.setOption(props.option)
	window.addEventListener('resize', resize)
})
// 配置变化时增量更新
watch(() => props.option, (newOpt) => chart?.setOption(newOpt), { deep: true })

onBeforeUnmount(() => {
	window.removeEventListener('resize', resize)
	chart?.dispose()
	chart = null
})
</script>

<template>
	<div ref="chartRef" class="chart"></div>
</template>
<style scoped>
.chart { width: 100%; height: 100%; }   /* 尺寸由父容器决定 */
</style>
```
使用：`<BaseChart :option="option" />`；也可进一步封装成 useEcharts 组合式函数（见[[HydraLib/Documents/Structured Notes/04.软件开发/前端开发/Vue3/组合式API|组合式API]]）。

# 数据与交互

### 异步数据 + loading
```JavaScript
chart.showLoading({ text: '加载中...' })
const data = await fetchChartData()
chart.hideLoading()
chart.setOption({ series: [{ data }] })
```

### 事件监听
```JavaScript
chart.on('click', (params) => {
	console.log(params.name, params.value, params.seriesType)
})
```

### 通用技巧
- 注册主题：`echarts.registerTheme('dark', {...})`，init 时传入主题名
- `dataset` + `encode` 配置数据，多个系列共用一份数据
- `formatter` 支持模板字符串与回调函数，实现自定义提示

# 注意事项

- ❌ 容器没有宽高（或初始化时处于 hidden 状态），图不显示或尺寸为 0；显示后需手动 `resize()`
- ❌ 同一容器重复 `init`（用 `echarts.getInstanceByDom` 判断复用实例）
- ❌ 组件卸载不 `dispose`、不移除 resize 监听（内存泄漏）
- ❌ 按需引入漏注册图表/组件报 "Unknown series"
- ✅ 实例不要放进 ref / reactive（Proxy 会拖慢渲染，用普通变量）
