HTML 文档有严格的标准结构，由「文档类型声明、根元素、头部区域、主体区域」四部分组成，遵循语义化和规范的结构能保证浏览器正确解析、提升可访问性和 SEO 效果。

```HTML
<!DOCTYPE html>
<html lang="zh-CN">
	<head>
		<meta charset="UTF-8">
		<meta name="viewport" content="width=device-width, initial-scale=1.0">
		<title>文档标题</title>
	</head>
	<body>
		<!-- 页面可见内容 -->
	</body>
</html>
```


1. 根元素`<html>`
包裹整个文档的所有内容。

| 属性名    | 取值                                | 用法说明                           |
| ------ | --------------------------------- | ------------------------------ |
| `lang` | 语言代码（如 `zh-CN` 简体中文、`en-US` 美式英语） | 指定文档语言，利于 SEO、屏幕阅读器识别、浏览器翻译功能。 |

2. 头部区域`<head>`
包裹页面元数据。

`<meta>`元数据标签

|属性组合|作用|示例|注意事项|
|---|---|---|---|
|`charset`|指定文档字符编码|`<meta charset="UTF-8">`|**必须放在 `<head>` 最前面**，避免中文乱码；UTF-8 是通用首选编码。|
|`name="viewport"`|移动端视口配置（响应式必备）|`<meta name="viewport" content="width=device-width, initial-scale=1.0">`|核心配置：`width=device-width`（宽度 = 设备宽度）、`initial-scale=1.0`（初始缩放 1.0）；禁止 `user-scalable=no`（会剥夺用户缩放权限，影响无障碍）。|
|`name="description"`|页面描述（SEO 核心）|`<meta name="description" content="这是页面的简短描述，150字以内">`|搜索引擎结果页（SERP）会显示此内容，影响点击率。|
|`name="keywords"`|页面关键词（SEO 辅助）|`<meta name="keywords" content="关键词1,关键词2,关键词3">`|现代搜索引擎权重较低，但仍可补充。|
|`name="author"`|页面作者|`<meta name="author" content="作者名">`|标注文档作者。|

`<title>`标题标签
定义页面标题，显示在浏览器标签栏、书签标题、搜索引擎结果页标题。

`<link>` 外部资源链接标签

|属性组合|作用|示例|
|---|---|---|
|`rel="stylesheet" href="CSS地址"`|引入外部 CSS|`<link rel="stylesheet" href="style.css">`|
|`rel="icon" href="图标地址"`|引入网站图标（favicon）|`<link rel="icon" href="favicon.ico">`|

