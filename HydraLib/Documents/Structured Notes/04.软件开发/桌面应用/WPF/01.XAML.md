# XAML概述
XAML(eXtensible Application Markup Language，可扩展应用程序标记语言)是微软基于XML的声明式UI语言，用于WPF、UWP/WinUI、MAUI等框架描述界面
一个XAML文件对应一个窗口/页面，与后台代码文件(code-behind)配合：
- XAML负责界面外观(声明控件、布局、样式、绑定)
- C#后台代码负责行为逻辑(事件处理、数据操作)
- 编译时XAML被编译为BAML二进制格式嵌入程序集，运行时加载更快

XML是严格的结构化文本：标签区分大小写、必须闭合、属性值必须加引号，一个文件只能有一个根元素

### 附加属性
`Grid.Row`、`DockPanel.Dock`、`Canvas.Left`这类"面板名.属性名"形式是附加属性(Attached Property)：属性定义在面板上，却设置在子元素上，父面板据此排列子元素

### 三种属性赋值语法
1. 特性(Attribute)语法：`<Button Background="Red" Content="确定"/>`，最常用
2. 属性元素(Property Element)语法：值是复杂对象时使用
```XML
<Button Content="确定">
    <Button.Background>
        <SolidColorBrush Color="Red"/>
    </Button.Background>
</Button>
```
3. 内容(Content)语法：ContentControl的Content可写成标签内容，`<Button>确定</Button>`等价于`Content="确定"`

特性值以`{`开头会被解析为标记扩展；需要字面`{`时用`{}`转义，如`Text="{}{这不是绑定}"`

### 核心类继承链(理解一切的基础)
`Object` → `DispatcherObject`(单线程亲和，UI元素只能在创建它的线程访问) → `DependencyObject`(依赖属性宿主) → `Visual`(渲染) → `UIElement`(输入/布局事件) → `FrameworkElement`(数据绑定/样式/资源/逻辑树) → `Control`(模板+Foreground等) → `ContentControl`(单内容)/`ItemsControl`(集合)/`HeaderedContentControl`等
看一个控件能用什么属性，看它继承了哪条链：能用`{Binding}`目标的属性基本都是依赖属性，能放`Content`的都是ContentControl后代


# `<Window>`标签
WPF窗口的根元素，对应`System.Windows.Window`类，xaml与同名.xaml.cs后台文件通过partial类配对
App.xaml中的`StartupUri="MainWindow.xaml"`指定程序启动时显示的窗口
```XML
<Window x:Class="MyApp.MainWindow"
        xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        xmlns:local="clr-namespace:MyApp"
        Title="主窗口" Height="450" Width="800"
        WindowStartupLocation="CenterScreen"
        ResizeMode="CanResize">
    <!-- 客户区：只能有1个直接子元素，通常是布局面板 -->
</Window>
```

### xmlns命名空间
|  前缀  |                    地址                   |            作用            |
| :--: | :--------------------------------------: | :----------------------: |
| (默认) | http://schemas.microsoft.com/winfx/2006/xaml/presentation | WPF核心命名空间，内置控件、面板、画刷等 |
| `x`  | http://schemas.microsoft.com/winfx/2006/xaml | XAML语言命名空间，x:Class、x:Name、x:Key等 |
| local | clr-namespace:项目命名空间 | 映射自定义类，如`local:MyConverter` |
| d/mc | expression/blend/2008、markup-compatibility/2006 | 设计器与兼容性标记，可省略 |

### 窗口常用属性
|                     属性                      |                  作用                  |                                                            取值                                                             |
|:---------------------------------------------:|:--------------------------------------:|:---------------------------------------------------------------------------------------------------------------------------:|
|                   `x:Class`                   |           关联后台partial类            |                                              "命名空间.类名"，必须与后台类一致                                              |
|                    `Title`                    |               标题栏文字               |                                                           字符串                                                            |
|               `Width`/`Height`                | 初始宽高，单位为设备无关像素(1/96英寸) |                                                            数值                                                             |
| `MinWidth`/`MaxWidth`/`MinHeight`/`MaxHeight` |                尺寸范围                |                                                数值，优先级高于Width/Height                                                 |
|            `WindowStartupLocation`            |                启动位置                | Manual(默认，按Left/Top定位，未设则系统决定)、CenterScreen(鼠标所在屏幕中央)、CenterOwner(居中于Owner，未设Owner时同Manual) |
|                 `WindowState`                 |               启动时状态               |                                             Normal(默认)、Minimized、Maximized                                              |
|                 `ResizeMode`                  |                缩放模式                |                                  NoResize、CanMinimize、CanResize(默认)、CanResizeWithGrip                                  |
|                 `WindowStyle`                 |                边框样式                |                               None、SingleBorderWindow(默认)、ThreeDBorderWindow、ToolWindow                                |
|                `SizeToContent`                |           窗口自适应内容大小           |                                         Manual(默认)、Width、Height、WidthAndHeight                                         |
|                   `Topmost`                   |                是否置顶                |                                                    true/false，默认false                                                    |
|                `ShowInTaskbar`                |           是否显示任务栏按钮           |                                                      true(默认)/false                                                       |
|                    `Icon`                     |                窗口图标                |                                               ico文件路径，如`Icon="app.ico"`                                               |
|                 `Background`                  |               客户区背景               |                                                         颜色或画刷                                                          |
|             `AllowsTransparency`              |   窗口透明(须配合WindowStyle="None")   |                                                    true/false，默认false                                                    |
|                 `Left`/`Top`                  |         屏幕坐标，最大化时无效         |                                                            数值                                                             |

### 窗口常用事件
1. `Loaded`：窗口加载完成，适合初始化数据
2. `Closing`：关闭前触发，参数`CancelEventArgs`，`e.Cancel = true`可取消关闭(常用于未保存提示)
3. `Closed`：关闭后触发，不可取消；窗口关闭后无法再打开
4. `Activated`/`Deactivated`：窗口获得/失去焦点激活
5. `SourceInitialized`：窗口句柄创建完成

生命周期顺序：SourceInitialized → Activated → Loaded → ContentRendered

事件在XAML中声明、后台实现：`Closing="Window_Closing"`，后台签名`void Window_Closing(object sender, CancelEventArgs e)`
# App.xaml
程序级XAML，根元素为`<Application>`，对应`System.Windows.Application`类，负责全局配置
```xml
<Application x:Class="MyApp.App"
             xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
             xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
             StartupUri="MainWindow.xaml"
             ShutdownMode="OnLastWindowClose">
    <Application.Resources>
        <!-- 全局资源，所有窗口共享 -->
    </Application.Resources>
</Application>
```
1. `StartupUri`：启动时自动创建并显示的窗口；第一个实例化的窗口自动成为主窗口(Application.MainWindow)
2. `ShutdownMode`：程序退出时机，OnLastWindowClose(默认，最后一个窗口关闭时)、OnMainWindowClose(主窗口关闭即退出)、OnExplicitShutdown(只能显式调用`Shutdown()`)；先显示登录窗的场景需设为OnExplicitShutdown，登录成功后再打开主窗口
3. App.xaml.cs可处理`Application_Startup`(启动)、`DispatcherUnhandledException`(全局UI异常兜底)等事件


# 布局面板
面板继承自`Panel`，通过`Children`集合容纳多个子元素；Window、Button等ContentControl只能有1个直接子元素，所以窗口内容通常先套一层面板

|       面板        |            排列方式            |
| :---------------: | :----------------------------: |
| `Grid`            | 网格行列布局，最常用           |
| `StackPanel`      | 水平/垂直单行堆叠              |
| `DockPanel`       | 向四边停靠                     |
| `WrapPanel`       | 流式排列，排满自动换行/换列    |
| `Canvas`          | 绝对坐标定位                   |
| `UniformGrid`     | 等大小行列(位于Primitives命名空间) |
| `VirtualizingStackPanel` | 虚拟化堆叠，只渲染可见项，ListBox默认使用 |

### Grid
1. `RowDefinitions`/`ColumnDefinitions`定义行列
2. 子元素用附加属性`Grid.Row`、`Grid.Column`定位(从0开始，缺省为0)
3. `Grid.RowSpan`、`Grid.ColumnSpan`跨行跨列
4. 行高列宽三种取值：
   - 绝对值：`Height="100"`固定
   - `Auto`：按内容自适应
   - 比例：`Height="*"`占满剩余空间，`"2*"`占2份，未定义行列时默认`*`
5. `ShowGridLines="True"`显示虚线，调试布局用
6. `GridSplitter`可拖动调整行列宽高

```xml
<Grid>
    <Grid.RowDefinitions>
        <RowDefinition Height="Auto"/>   <!-- 自适应内容 -->
        <RowDefinition Height="*"/>      <!-- 占1份 -->
        <RowDefinition Height="2*"/>     <!-- 占2份 -->
    </Grid.RowDefinitions>
    <Grid.ColumnDefinitions>
        <ColumnDefinition Width="200"/>
        <ColumnDefinition/>              <!-- 默认* -->
    </Grid.ColumnDefinitions>
    <Button Grid.Row="1" Grid.Column="1" Grid.ColumnSpan="2" Content="跨两列"/>
</Grid>
```

### StackPanel
1. `Orientation`排列方向：Vertical(默认)、Horizontal
2. 子元素按内容占位，超出面板部分被直接裁掉，不会换行

### DockPanel
1. 附加属性`DockPanel.Dock`：Left/Top/Right/Bottom，按声明顺序依次停靠
2. `LastChildFill="True"`(默认)：最后一个子元素填满剩余空间

### WrapPanel
1. `Orientation`：Horizontal(默认，从左到右排满换行)、Vertical
2. `ItemWidth`/`ItemHeight`统一子元素尺寸

### Canvas
1. 绝对定位，子元素用附加属性`Canvas.Left`/`Canvas.Top`(或Right/Bottom)
2. `Canvas.ZIndex`控制叠加顺序，值大的在上层
3. 不随窗口缩放，适合绘图、图表类界面


# 常用控件
|          控件          |       说明       |                                          关键属性                                           |
| :------------------: | :------------: | :-------------------------------------------------------------------------------------: |
|       `Button`       |       按钮       |                  Content、Click、Command、IsDefault(回车触发)、IsCancel(Esc触发)                  |
|     `TextBlock`      |    只读文本，轻量     |          Text、TextWrapping(NoWrap/Wrap/WrapWithOverflow)、TextTrimming、Inlines           |
|       `Label`        |       标签       |                              Content、Target(助记键，配合`_文件`写法)                              |
|      `TextBox`       |    单/多行文本框     |           Text、TextWrapping、AcceptsReturn、IsReadOnly、MaxLength、TextChanged事件            |
|    `PasswordBox`     |      密码框       |                             Password、PasswordChar、MaxLength                             |
|      `CheckBox`      |      复选框       |                             IsChecked(可空bool)、IsThreeState                              |
|    `RadioButton`     |      单选按钮      |                                  GroupName分组、IsChecked                                  |
|      `ListBox`       |       列表       |   ItemsSource、SelectedItem、SelectionMode(Single/Multiple/Extended)、DisplayMemberPath    |
|      `ListView`      |    列表(支持多列)    |                 ItemsSource、View(GridView定义列)、ItemTemplate、SelectedItem                 |
|      `ComboBox`      |      下拉框       |                        ItemsSource、SelectedIndex、IsEditable、Text                        |
|    `ItemsControl`    | 最基础集合控件(无选中概念) |                  ItemsSource、ItemTemplate、ItemsPanel、AlternationCount                   |
|       `Image`        |       图片       |                     Source、Stretch(None/Fill/Uniform/UniformToFill)                     |
|       `Slider`       |       滑块       |                 Minimum、Maximum、Value、TickFrequency、IsSnapToTickEnabled                 |
|    `ProgressBar`     |      进度条       |                      Minimum、Maximum、Value、IsIndeterminate(不确定进度)                       |
|     `DatePicker`     |      日期选择      |                                SelectedDate、DisplayDate                                 |
| `Menu`/`ContextMenu` |       菜单       |                      MenuItem的Header、Command、Icon、InputGestureText                      |
|     `TabControl`     |      选项卡       |                                TabItem的Header、IsSelected                                |
|      `GroupBox`      |     带标题分组框     |                                         Header                                          |
|      `Expander`      |      折叠面板      |                            Header、IsExpanded、ExpandDirection                            |
|    `ScrollViewer`    |      滚动容器      | VerticalScrollBarVisibility/HorizontalScrollBarVisibility(Auto/Visible/Hidden/Disabled) |
|      `DataGrid`      |      数据表格      |                 ItemsSource、AutoGenerateColumns、Columns、CanUserAddRows                  |
|      `TreeView`      |      树形列表      |                       TreeViewItem的Header、IsExpanded、ItemsSource                        |
|       `Border`       |     装饰性容器      |              CornerRadius圆角、Background、BorderBrush、BorderThickness、Padding              |
|      `Viewbox`       |      缩放容器      |                           Stretch，子元素按容器大小等比缩放，做分辨率无关图标/图形很方便                           |

注意内容属性的区别：TextBox/PasswordBox用`Text`，Button/Label等ContentControl用`Content`，ListBox/ComboBox等集合控件用`Items`/`ItemsSource`
图片路径：项目内资源图片(Build Action设为Resource)直接写`Source="/Images/logo.png"`；本地文件用绝对/相对路径；网络图片直接给URL

### 控件内容模型
- `ContentControl`(Button/Label/Window/CheckBox…)：单一Content，可以是任意对象——字符串、控件甚至整个布局面板
- `ItemsControl`(ListBox/ComboBox/TreeView/Menu…)：Items集合，每项用ItemTemplate呈现
- `HeaderedContentControl`(GroupBox/Expander/TabItem)：Header+Content两部分
- `Decorator`(Border/Viewbox)：单一Child的装饰容器


# 通用属性
所有可视化元素(FrameworkElement)共有
1. `x:Name`/`Name`：元素名称，后台代码通过名称直接访问控件，同一XAML内不能重复且二者只能设一个；`Name`是FrameworkElement的属性(所有控件都有)，`x:Name`是指令，还能给Storyboard动画等非控件对象命名
2. `Width`/`Height`及Min/Max系列：尺寸；`ActualWidth`/`ActualHeight`只读，是运行时实际渲染尺寸
3. `Margin`：外边距，`"10"`四边相同，`"10,5"`左右/上下，`"左,上,右,下"`
4. `Padding`：内边距，格式同Margin(仅部分控件支持，如Button、Border、TextBox)
5. `HorizontalAlignment`：水平对齐，Left/Center/Right/Stretch(默认)
6. `VerticalAlignment`：垂直对齐，Top/Center/Bottom/Stretch(默认)
7. `Background`/`Foreground`：背景色/前景色(文字颜色)
8. `BorderBrush`/`BorderThickness`：边框颜色/粗细，如`BorderThickness="1"`或`"1,0,0,0"`
9. `FontSize`：字号数值，默认约12；`FontFamily`字体如"微软雅黑"；`FontWeight`取值Normal/Bold/Light/SemiBold；`FontStyle`取值Normal/Italic
10. `Visibility`：可见性，Visible(可见)/Hidden(隐藏但占位)/Collapsed(隐藏且不占位，最常用)
11. `Opacity`：不透明度0~1
12. `IsEnabled`：是否可用，false时禁用置灰且不响应输入
13. `ToolTip`：鼠标悬停提示文字
14. `Cursor`：鼠标指针样式，如Hand、Wait、Arrow、IBeam
15. `Tag`：空置属性，可存任意对象当自定义数据用
16. `Focusable`：能否获得焦点

### 颜色与画刷
1. 命名颜色：`Background="Red"`、`"LightBlue"`等
2. 十六进制：`#RRGGBB`、`#AARRGGBB`(AA为透明度，00全透明，FF不透明)，也支持`#RGB`、`#ARGB`缩写
3. 无色/透明：`Background="{x:Null}"`、`Background="Transparent"`
4. 渐变画刷(复杂对象用属性元素语法)：
```xml
<LinearGradientBrush StartPoint="0,0" EndPoint="1,1">
    <GradientStop Color="White" Offset="0"/>
    <GradientStop Color="SkyBlue" Offset="1"/>
</LinearGradientBrush>
```
5. 图片背景：`<ImageBrush ImageSource="bg.png" Stretch="UniformToFill"/>`


# 标记扩展
花括号`{}`语法，把属性值指向其他对象/数据，是XAML区别于普通XML的核心机制
1. `{StaticResource key}`：引用资源字典中的资源，加载时一次性解析，不能引用声明在它后面的资源
2. `{DynamicResource key}`：动态引用，资源变化时自动更新(如换肤、系统主题切换)，允许前向引用
3. `{Binding ...}`：数据绑定，见下节
4. `{x:Static 成员}`：引用静态字段/属性/枚举，如`{x:Static SystemColors.WindowBrush}`、`{x:Static local:Config.AppName}`
5. `{x:Null}`：显式空值
6. `{x:Type 类型}`：获取Type对象，如样式的TargetType
7. `{TemplateBinding 属性}`：在控件模板内单向绑定宿主控件属性
8. `{x:Array Type=...}`：声明数组

### x:指令
|      指令       |                        作用                        |
| :-------------: | :------------------------------------------------: |
| `x:Class`       | 指定根元素关联的后台partial类，编译时两份代码合并  |
| `x:Name`        | 把元素注册到XAML名称域，后台代码可直接访问         |
| `x:Key`         | 资源在字典中的键，StaticResource/DynamicResource按它查找 |
| `x:Shared`      | 资源是否共享同一实例，默认true                     |
| `x:FieldModifier` | 控件生成字段的访问级别，如public                 |

### 自定义标记扩展
继承`MarkupExtension`重写`ProvideValue`，类名以Extension结尾(使用时可省略后缀)：
```csharp
public class VersionExtension : MarkupExtension
{
    public override object ProvideValue(IServiceProvider serviceProvider)
        => DateTime.Now.ToString("yyyy-MM-dd HH:mm");
}
```
`<TextBlock Text="{local:Version}"/>`，适合注入本地化文本、配置值等场景；WPF源码中的Binding/StaticResource本身就是这样实现的


# 数据绑定
把控件属性与数据源关联，源变化自动更新UI；源对象需实现`INotifyPropertyChanged`接口(或使用依赖属性)才有自动通知能力
```xml
<TextBox Text="{Binding UserName, Mode=TwoWay, UpdateSourceTrigger=PropertyChanged}"/>
<TextBlock Text="{Binding SelectedItem.Name, ElementName=listUsers}"/>
```

|        属性        |          作用          |                        取值                        |
| :----------------: | :--------------------: | :------------------------------------------------: |
| `Path`             | 数据源属性路径         | UserName、Items[0].Name，写第一项时可省略"Path="   |
| `Mode`             | 绑定方向               | OneWay(源→目标)、TwoWay(双向)、OneWayToSource(目标→源)、OneTime(仅一次)、Default(依属性而定) |
| `Source`           | 显式指定源对象         | {StaticResource myData}                            |
| `ElementName`      | 以界面元素为源         | listUsers                                          |
| `RelativeSource`   | 相对源                 | {RelativeSource Self}、{RelativeSource AncestorType=Window} |
| `UpdateSourceTrigger` | TwoWay时源更新时机  | Default(默认，TextBox为LostFocus)、PropertyChanged(即时)、Explicit |
| `Converter`        | 值转换器(实现IValueConverter) | {StaticResource myConverter}                 |
| `StringFormat`     | 格式化显示             | {}{0:C}、yyyy-MM-dd、{}{0:N2}                      |
| `FallbackValue`    | 绑定失败时的显示值     | 任意值                                             |
| `TargetNullValue`  | 源值为null时的显示值   | 任意值                                             |
| `IsAsync`          | 异步取值不卡UI         | true/false                                         |

### RelativeSource四种模式
1. `Self`：绑定元素自身的另一属性，如`Width="{Binding RelativeSource={RelativeSource Self}, Path=Height}"`
2. `FindAncestor`/`AncestorType`：向上找指定类型祖先，如`{Binding RelativeSource={RelativeSource AncestorType=Window}, Path=Title}`；`AncestorLevel=2`表示跳过第1层匹配
3. `TemplatedParent`：在ControlTemplate里引用模板应用到的控件(与TemplateBinding等价但功能更强)
4. `PreviousData`：绑定集合中前一项，做增量显示

绑定生效的关键：窗口(或容器)的`DataContext`设置为数据对象，子元素继承该上下文：
```csharp
public MainWindow()
{
    InitializeComponent();
    this.DataContext = new MainViewModel();  // 实现INotifyPropertyChanged
}
```

### 值转换器
绑定两端类型不匹配时用转换器中转，实现`IValueConverter`的Convert(源→目标)/ConvertBack(目标→源)两个方法：
```csharp
public class BoolToVisibilityConverter : IValueConverter
{
    public object Convert(object value, Type targetType, object parameter, CultureInfo culture)
        => (bool)value ? Visibility.Visible : Visibility.Collapsed;

    public object ConvertBack(object value, Type targetType, object parameter, CultureInfo culture)
        => (Visibility)value == Visibility.Visible;
}
```
先声明为资源`<local:BoolToVisibilityConverter x:Key="BoolToVis"/>`(local指向转换器所在命名空间)，再使用`Visibility="{Binding IsLoading, Converter={StaticResource BoolToVis}}"`
`ConverterParameter="xxx"`可在Convert里通过parameter接收附加参数；`IMultiValueConverter`配合MultiBinding实现多输入转换

### 多路绑定
多个源合成一个值，用`MultiBinding`(通常配合转换器或StringFormat)：
```xml
<TextBlock.Text>
    <MultiBinding StringFormat="{}{0} {1}">
        <Binding Path="FirstName"/>
        <Binding Path="LastName"/>
    </MultiBinding>
</TextBlock.Text>
```

### 数据验证
绑定层数据校验，失败时控件进入错误状态(TextBox默认红框)：
```xml
<TextBox>
    <TextBox.Text>
        <Binding Path="Age" UpdateSourceTrigger="PropertyChanged" ValidatesOnExceptions="True">
            <Binding.ValidationRules>
                <local:AgeRangeRule Min="1" Max="120"/>   <!-- 自定义规则继承ValidationRule -->
            </Binding.ValidationRules>
        </Binding>
    </TextBox.Text>
</TextBox>
```
```csharp
public class AgeRangeRule : ValidationRule
{
    public int Min { get; set; }
    public int Max { get; set; }

    public override ValidationResult Validate(object value, CultureInfo culture)
        => int.TryParse(value as string, out int age) && age >= Min && age <= Max
            ? ValidationResult.ValidResult
            : new ValidationResult(false, $"年龄须在{Min}~{Max}之间");
}
```
1. 内置规则：`ExceptionValidationRule`(类型转换失败或源setter抛异常时报错，等价`ValidatesOnExceptions=True`)、`DataErrorValidationRule`(源实现`IDataErrorInfo`，等价`ValidatesOnDataErrors=True`)
2. 更现代的方式：源实现`INotifyDataErrorInfo`(支持异步、多错误)，MVVM库中即CommunityToolkit的`ObservableValidator`
3. 自定义错误提示：设置`Validation.ErrorTemplate`；读取错误用附加属性`Validation.Errors`，监听`Validation.Error`附加事件
4. 默认规则在源更新(如LostFocus)时执行，注意与UpdateSourceTrigger配合


# 资源与样式
### 资源(Resource)
可复用对象集中存放，本质是字典，查找顺序：当前元素Resources → 向上逐层 → Window.Resources → App.xaml的Application.Resources → 系统主题资源(就近优先，近处同名覆盖远处)
```xml
<Window.Resources>
    <SolidColorBrush x:Key="MainBrush" Color="DodgerBlue"/>
    <Style x:Key="BtnStyle" TargetType="Button">
        <Setter Property="Background" Value="{StaticResource MainBrush}"/>
        <Setter Property="FontSize" Value="16"/>
        <Setter Property="Padding" Value="10,5"/>
    </Style>
</Window.Resources>
```
使用：`<Button Style="{StaticResource BtnStyle}" Content="登录"/>`
1. `x:Key`是资源的键，`TargetType`限定样式作用的控件类型
2. Style省略x:Key时成为隐式样式，自动套用到范围内所有同TargetType控件
3. `BasedOn="{StaticResource 父样式}"`继承已有样式

### 资源字典合并
样式、模板通常拆成独立.xaml(ResourceDictionary)文件统一管理：
```xml
<Window.Resources>
    <ResourceDictionary>
        <ResourceDictionary.MergedDictionaries>
            <ResourceDictionary Source="Themes/Colors.xaml"/>
            <ResourceDictionary Source="Themes/Buttons.xaml"/>
        </ResourceDictionary.MergedDictionaries>
        <!-- 本窗口独有的资源写在这里 -->
    </ResourceDictionary>
</Window.Resources>
```
1. 跨程序集引用用pack URI：`Source="pack://application:,,,/MyLib;component/Themes/Colors.xaml"`
2. 同名资源：合并字典中后声明的覆盖先声明的，本地直接声明的优先级最高
3. App.xaml里合并全局字典即实现整应用统一主题；换肤=运行时替换合并字典


# 触发器
触发器(Trigger)让样式/模板在条件满足时自动改属性，条件失效后自动还原——是"纯声明式UI响应"的关键，优先级高于样式Setter、低于本地值

|     类型     |      触发条件      |           典型用途           |
| :----------: | :----------------: | :--------------------------: |
| `Trigger`    | 依赖属性等于指定值 | IsMouseOver悬停变色          |
| `MultiTrigger` | 多个属性条件同时满足 | 悬停且获得焦点才高亮     |
| `DataTrigger` | 绑定数据等于指定值 | 数量<10时红色警示            |
| `MultiDataTrigger` | 多个绑定条件同时满足 | 组合数据条件           |
| `EventTrigger` | 路由事件发生      | 启动动画(不能放Setter)       |

可用位置：`Style.Triggers`、`ControlTemplate.Triggers`、`DataTemplate.Triggers`
```xml
<Style TargetType="Button">
    <Style.Triggers>
        <!-- 属性触发器 -->
        <Trigger Property="IsMouseOver" Value="True">
            <Setter Property="Foreground" Value="White"/>
        </Trigger>
        <!-- 多条件：全部满足才生效 -->
        <MultiTrigger>
            <MultiTrigger.Conditions>
                <Condition Property="IsMouseOver" Value="True"/>
                <Condition Property="IsKeyboardFocused" Value="True"/>
            </MultiTrigger.Conditions>
            <Setter Property="Background" Value="Orange"/>
        </MultiTrigger>
        <!-- 数据触发：绑定的数据值变化时生效 -->
        <DataTrigger Binding="{Binding Score}" Value="0">
            <Setter Property="Foreground" Value="Red"/>
        </DataTrigger>
        <!-- 事件触发：只能放动画动作 -->
        <EventTrigger RoutedEvent="MouseEnter">
            <BeginStoryboard>
                <Storyboard>
                    <DoubleAnimation Storyboard.TargetProperty="Opacity" To="0.6" Duration="0:0:0.3"/>
                </Storyboard>
            </BeginStoryboard>
        </EventTrigger>
    </Style.Triggers>
</Style>
```
1. `DataTrigger`的Binding写法与普通绑定一致，可直接绑定枚举/bool/字符串，MVVM中"数据驱动UI"的主力
2. Trigger还支持`EnterActions`/`ExitActions`(进入/离开条件时执行动作，如动画)，与Setter可共存
3. 触发器改的是属性值，不产生事件；需要执行命令/方法还是得走绑定+命令或事件


# 模板
样式(Style)只能改现有属性值，模板(Template)能彻底重定义控件/数据的"长相"：

|     模板     |             作用             |              主要使用处              |
| :----------: | :--------------------------: | :----------------------------------: |
| `DataTemplate` | 定义数据对象的显示外观     | ContentControl.ContentTemplate、ItemsControl.ItemTemplate |
| `ControlTemplate` | 重定义控件自身视觉结构 | Style的Template属性                  |
| `ItemsPanelTemplate` | 指定集合项的排布面板 | ItemsControl.ItemsPanel              |
| `HierarchicalDataTemplate` | 带子级的数据模板 | TreeView.ItemTemplate            |

### DataTemplate
定义"数据长什么样"，DataContext自动是集合中的单个数据项，内部直接绑定该项属性：
```xml
<ListBox ItemsSource="{Binding Users}">
    <ListBox.ItemTemplate>
        <DataTemplate>
            <StackPanel Orientation="Horizontal">
                <TextBlock Text="{Binding Name}" FontWeight="Bold" Width="80"/>
                <TextBlock Text="{Binding Age}"/>
            </StackPanel>
        </DataTemplate>
    </ListBox.ItemTemplate>
</ListBox>
```
1. 按类型自动选择模板：`<DataTemplate DataType="{x:Type vm:UserViewModel}">`(无x:Key)，该类型数据出现时自动渲染——MVVM视图装配的核心手段
2. `DataTemplateSelector`子类可在代码里按数据动态返回不同模板，赋给`ItemTemplateSelector`
3. `ContentPresenter`是模板中"挖坑"的地方：ControlTemplate用`ContentPresenter`显示Content，ItemsControl用`ItemsPresenter`显示项集合

### ControlTemplate
完全重定义控件外观，模板内用`TemplateBinding`读宿主控件属性、用Triggers响应宿主状态：
```xml
<Style x:Key="RoundBtn" TargetType="Button">
    <Setter Property="Template">
        <Setter.Value>
            <ControlTemplate TargetType="Button">
                <Border Background="{TemplateBinding Background}"
                        CornerRadius="8"
                        BorderBrush="{TemplateBinding BorderBrush}"
                        BorderThickness="{TemplateBinding BorderThickness}"
                        Padding="{TemplateBinding Padding}">
                    <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
                </Border>
                <ControlTemplate.Triggers>
                    <Trigger Property="IsMouseOver" Value="True">
                        <Setter Property="Opacity" Value="0.85"/>
                    </Trigger>
                </ControlTemplate.Triggers>
            </ControlTemplate>
        </Setter.Value>
    </Setter>
</Style>
```
模板内漏写`ContentPresenter`会"吞掉"按钮文字；视觉状态用`IsMouseOver`、`IsPressed`、`IsEnabled`等触发器响应

### ItemsPanelTemplate
控制集合项怎么排布，换成WrapPanel即得流式标签云：
```xml
<ItemsControl ItemsSource="{Binding Tags}">
    <ItemsControl.ItemsPanel>
        <ItemsPanelTemplate>
            <WrapPanel/>
        </ItemsPanelTemplate>
    </ItemsControl.ItemsPanel>
</ItemsControl>
```

### HierarchicalDataTemplate
带`ItemsSource`的DataTemplate，告诉TreeView"子级在数据的哪个属性上"，树有多少层就套多少层：
```xml
<TreeView ItemsSource="{Binding Departments}">
    <TreeView.ItemTemplate>
        <HierarchicalDataTemplate ItemsSource="{Binding Children}">
            <TextBlock Text="{Binding Name}"/>
        </HierarchicalDataTemplate>
    </TreeView.ItemTemplate>
</TreeView>
```


# 依赖属性与附加属性
### 依赖属性(Dependency Property)
WPF属性系统的核心：属性值由`DependencyProperty`对象托管，而非存在普通字段里，因此才具备——数据绑定目标、样式/触发器支持、动画支持、属性值继承(如FontSize沿树向下传递)、自动变更通知、稀疏存储(未设值不占内存)
判定方法：能被Style的Setter设置、能当`{Binding}`目标、能被动画化的属性必然是依赖属性

自定义依赖属性(写自定义控件时)：
```csharp
public class RatingBar : Control
{
    public static readonly DependencyProperty ValueProperty =
        DependencyProperty.Register(nameof(Value), typeof(double), typeof(RatingBar),
            new PropertyMetadata(0.0, (d, e) => ((RatingBar)d).OnValueChanged()));

    public double Value
    {
        get => (double)GetValue(ValueProperty);
        set => SetValue(ValueProperty, value);
    }

    private void OnValueChanged() { /* 值变化逻辑写这里 */ }
}
```
1. 包装器getter/setter里不要写任何逻辑(绑定、样式可能绕过它们直接SetValue)，逻辑放`PropertyMetadata`的变更回调
2. 只读依赖属性用`RegisterReadOnly`返回`DependencyPropertyKey`
3. 自定义控件默认主题样式放`Themes/Generic.xaml`，类上加`[TemplatePart]`特性声明模板部件

### 属性值优先级
同一属性被多来源赋值时，从高到低：
属性系统强制(动画) > 本地值(XAML特性/SetValue) > 模板触发器 > 模板属性 > 样式触发器 > 样式Setter > 主题样式 > 属性继承 > 默认值
经典陷阱：控件本地写了`Background="Red"`，样式触发器改Background永远不生效——本地值优先级高于任何样式设置

### 附加属性本质
附加属性=依赖属性+一对静态访问器`GetXXX(DependencyObject)`/`SetXXX(DependencyObject, value)`，因此可"借宿"在任何对象上。自定义：
```csharp
public static class HintHelper
{
    public static readonly DependencyProperty HintProperty =
        DependencyProperty.RegisterAttached("Hint", typeof(string), typeof(HintHelper),
            new PropertyMetadata(""));

    public static void SetHint(DependencyObject d, string value) => d.SetValue(HintProperty, value);
    public static string GetHint(DependencyObject d) => (string)d.GetValue(HintProperty);
}
```
`<TextBox local:HintHelper.Hint="请输入用户名"/>`——MVVM行为(Behavior)、PasswordBox绑定等场景都靠附加属性扩展控件


# 路由事件
普通.NET事件只挂在事件拥有者上；路由事件(Routed Event)沿元素树传播，父容器可以统一响应子控件的事件(如Window统一处理所有按钮的Click)

|    策略    |         传播方向         |           典型事件           |
| :--------: | :----------------------: | :--------------------------: |
| Bubbling冒泡 | 源元素 → 逐级向上 → 根 | Click、MouseDown、KeyDown    |
| Tunneling隧道 | 根 → 逐级向下 → 源元素 | PreviewMouseDown、PreviewKeyDown |
| Direct直接 | 仅源元素自身(同普通事件) | MouseEnter、Loaded           |

1. 输入事件都是成对的：先`PreviewXXX`(隧道，根→源)后`XXX`(冒泡，源→根)；隧道先于冒泡，Window的PreviewKeyDown早于Button的KeyDown
2. `e.Handled = true`标记已处理，事件停止向上/向下传播；必须继续监听时用`AddHandler(事件, 处理器, handledEventsToo: true)`
3. 事件参数`RoutedEventArgs`：`Source`是逻辑树上的事件源头，`OriginalSource`是可视化树上真实命中元素(可能是控件内部部件)，`sender`是挂接处理器的元素
4. 隧道/冒泡配对仅输入事件有，Click、Loaded等只有单一路由方向

```xml
<!-- 父容器统一处理子元素事件，不必给每个按钮挂Click -->
<StackPanel ButtonBase.Click="Panel_Click">
    <Button Content="确定"/>
    <Button Content="取消"/>
</StackPanel>
```

### 命令(替代事件处理的选择)
`<Button Command="{Binding SaveCommand}" CommandParameter="{Binding SelectedUser}"/>`——按钮自动随`CanExecute`启用/禁用，详见MVVM节；菜单、工具栏、按钮优先用命令而不是Click事件


# MVVM模式
WPF官方推荐的应用架构，为绑定而生的三层结构：

|     层     |         职责         |              说明              |
| :--------: | :------------------: | :----------------------------: |
| Model      | 数据模型/业务逻辑    | 实体类、服务、数据访问         |
| View       | 界面(XAML)           | 只做展示，不含业务逻辑         |
| ViewModel  | 界面抽象/状态容器    | 暴露属性与命令供View绑定，不引用View |

依赖方向：View → ViewModel → Model。ViewModel完全不知道View存在，因此可单元测试；同一ViewModel可搭配不同View
数据流：View的DataContext设为ViewModel → 控件`{Binding}`读属性 → ViewModel属性变化通知UI → 用户操作经ICommand回调ViewModel

### INotifyPropertyChanged
```csharp
public class ViewModelBase : INotifyPropertyChanged
{
    public event PropertyChangedEventHandler? PropertyChanged;

    protected void OnPropertyChanged([CallerMemberName] string? name = null)
        => PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(name));
}

public class MainViewModel : ViewModelBase
{
    private string _userName = "";
    public string UserName
    {
        get => _userName;
        set { _userName = value; OnPropertyChanged(); }  // CallerMemberName自动传入"UserName"
    }
}
```

### ICommand与RelayCommand
```csharp
public class RelayCommand : ICommand
{
    private readonly Action<object?> _execute;
    private readonly Predicate<object?>? _canExecute;

    public RelayCommand(Action<object?> execute, Predicate<object?>? canExecute = null)
        => (_execute, _canExecute) = (execute, canExecute);

    public event EventHandler? CanExecuteChanged
    {
        add => CommandManager.RequerySuggested += value;
        remove => CommandManager.RequerySuggested -= value;
    }

    public bool CanExecute(object? parameter) => _canExecute?.Invoke(parameter) ?? true;
    public void Execute(object? parameter) => _execute(parameter);
}
```
ViewModel中：
```csharp
public ICommand SaveCommand { get; }

public MainViewModel() => SaveCommand = new RelayCommand(
    _ => Save(),          // Execute
    _ => !string.IsNullOrEmpty(UserName));  // CanExecute，不满足时按钮自动置灰
```
`<Button Content="保存" Command="{Binding SaveCommand}" CommandParameter="{Binding SelectedUser}"/>`

### ObservableCollection
集合属性用`ObservableCollection<T>`，增删项自动刷新UI(整个属性被替换时仍需手动通知)；集合元素类自身也要实现INotifyPropertyChanged，其属性变化才会反映到UI

### CommunityToolkit.Mvvm(微软官方库)
源生成器消除样板代码，现在实际项目的首选：
```csharp
public partial class MainViewModel : ObservableObject
{
    [ObservableProperty]
    private string userName = "";   // 自动生成public string UserName属性+变更通知

    [RelayCommand]
    private void Save() { }         // 自动生成SaveCommand(含CanExecute支持)

    [RelayCommand]
    private async Task LoadAsync() { }  // 自动生成LoadCommand，自动处理异步
}
```

### 视图与ViewModel装配
1. 简单场景：code-behind里`DataContext = new MainViewModel()`
2. 大型项目：依赖注入容器注册ViewModel，`Startup`中解析并显示
3. DataTemplate自动装配：ViewModel类型出现时自动渲染对应View，配合ContentControl实现"页面切换"
```xml
<!-- App.Resources中注册映射 -->
<DataTemplate DataType="{x:Type vm:UserViewModel}">
    <views:UserView/>
</DataTemplate>
<!-- 主窗口：<ContentControl Content="{Binding CurrentPage}"/>，CurrentPage是什么ViewModel就显示什么View -->
```


# 动画与Storyboard
WPF动画本质是"随时间插值修改依赖属性值"(所以普通CLR属性无法动画化)，XAML声明式动画放在`EventTrigger`里由`BeginStoryboard`启动

动画类型按属性值类型选：`DoubleAnimation`(尺寸/透明度/坐标)、`ColorAnimation`(颜色)、`ThicknessAnimation`(边距/圆角)、`PointAnimation`(点位)；逐段控制用关键帧如`DiscreteDoubleKeyFrame`、`SplineDoubleKeyFrame`

```xml
<!-- 点击按钮：透明度降到0.2再弹回 -->
<Button Content="动画">
    <Button.Triggers>
        <EventTrigger RoutedEvent="Button.Click">
            <BeginStoryboard>
                <Storyboard>
                    <DoubleAnimation Storyboard.TargetProperty="Opacity"
                                     From="1" To="0.2" Duration="0:0:0.5"
                                     AutoReverse="True"/>
                </Storyboard>
            </BeginStoryboard>
        </EventTrigger>
    </Button.Triggers>
</Button>
```

|     属性     |            作用            |
| :----------: | :------------------------: |
| From/To/By   | 起止值；只写By表示相对变化 |
| Duration     | 时长，`0:0:0.5`即时:分:秒  |
| AutoReverse  | 播完后反向回放             |
| RepeatBehavior | `"3x"`重复3次、Forever无限循环 |
| FillBehavior | 结束后HoldEnd保持终值(默认)/Stop还原 |
| BeginTime    | 延迟启动                   |
| EasingFunction | 缓动函数：BounceEase弹跳、ElasticEase弹性、CubicEase平滑等 |

1. 定位目标：`Storyboard.Target`(对象)与`Storyboard.TargetProperty`(属性)；Style/Template内用`TargetName`引用模板中x:Name元素
2. 加载即播：根元素`<Window.Triggers><EventTrigger RoutedEvent="Window.Loaded">`
3. 后台控制：`storyboard.Begin(this)`、`Pause()`/`Resume()`/`Stop()`；取当前值`GetTarget`
4. `FillBehavior="HoldEnd"`会让动画永远"占着"属性值，导致之后手动赋值失效，需`storyboard.Remove()`或设Stop


# 逻辑树与可视化树
- 逻辑树：XAML书写的元素嵌套关系(Window→Grid→Button)，`DataContext`、`FontSize`等属性继承、`StaticResource`查找、`FindName`沿逻辑树进行
- 可视化树：展开到控件内部部件(Button→ButtonChrome→ContentPresenter→TextBlock)，渲染、命中测试、路由事件的隧道/冒泡沿可视化树进行
- 遍历工具：`LogicalTreeHelper`、`VisualTreeHelper`；调试利器：VS的Live Visual Tree(实时可视化树)窗口
- 意义：理解`ContentPresenter`造成的"断层"——DataTemplate内部的`{Binding}`源是该模板的DataContext(数据项)而非外部控件；排查事件"莫名被Handled"时要想到控件内部部件已处理


# 设计时支持与热重载
1. `xmlns:d`/`xmlns:mc`与`mc:Ignorable="d"`：d:前缀特性只给设计器看，运行时忽略
2. 设计时假数据(预览界面显示内容，不影响运行时)：
```xml
xmlns:d="http://schemas.microsoft.com/expression/blend/2008"
xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
mc:Ignorable="d"
d:DataContext="{d:DesignInstance Type=vm:MainViewModel, IsDesignTimeCreatable=True}"
d:DesignWidth="800" d:DesignHeight="450"
```
3. XAML热重载：调试运行中修改XAML即时生效；改后台代码、新资源字典、改x:Name等需要重新编译
4. Live Visual Tree/Live Property Explorer：运行中实时查看元素树、改属性、选元素定位代码


# 跨框架XAML对比
|     框架     |       定位       |                XAML差异要点                |
| :----------: | :--------------: | :----------------------------------------: |
| WPF          | Windows桌面(.NET) | 本笔记主体；Binding运行时反射              |
| UWP/WinUI 3  | Windows现代应用   | `x:Bind`编译期绑定(类型安全、更快)，默认OneTime |
| .NET MAUI    | 跨平台移动/桌面   | 语法接近WPF，绑定默认OneWay；Triggers能力较弱 |
| Avalonia     | 跨平台桌面        | WPF风格；样式基于选择器(如`Button:pointer`)，更接近CSS |
| Uno Platform | 跨平台复用WinUI   | 直接用WinUI XAML API映射到各平台           |

布局、绑定、资源、模板等核心概念在各框架高度一致，掌握WPF XAML后迁移成本低；差异集中在绑定语法默认值、触发器/行为、样式选择器三块


# 常见易错点
1. `PasswordBox.Password`不是依赖属性，不能直接`{Binding}`(出于安全设计)，MVVM中需借助附加属性或行为间接绑定
2. `StaticResource`不能引用声明在它后面的资源，找不到直接抛XamlParseException；`DynamicResource`允许前向引用，找不到只是值为空
3. TextBox双向绑定默认失去焦点(LostFocus)才更新源，要即时更新需`UpdateSourceTrigger=PropertyChanged`
4. `Visibility`：Hidden隐藏但占位，Collapsed隐藏且不占位，误用Hidden会留空白
5. 同一元素不能同时设`Name`和`x:Name`(编译冲突)；`Name`是FrameworkElement的属性(所有控件都有)，Storyboard等非控件对象只能用`x:Name`
6. Window及所有ContentControl只能有1个直接子元素，多个控件必须先包一层面板
7. `x:Class`的"命名空间.类名"必须与后台partial类完全一致，否则报InitializeComponent不存在
8. 隐式样式(无x:Key)按精确类型匹配，TargetType="Button"不会套用到子类ToggleButton
9. 属性值以`{`开头都会被解析为标记扩展，字面花括号或StringFormat格式串要用`{}`前缀转义，如`Text="{}{绑定}"`、`StringFormat={}{0:C}`
10. Grid未声明行列时只有1行1列且默认尺寸`*`，所有子元素会叠在同一格
11. Margin(外边距)所有元素都有，Padding(内边距)仅部分控件有，不能互相替代
12. 本地值优先级高于样式/模板触发器：控件上直接写了`Background="Red"`，触发器对Background的修改不会生效；想让触发器生效就不要本地赋值
13. 触发器是"条件式"的：条件失效后自动还原，不是一次性的状态修改；需要持久变化应改数据或用事件
14. `EventTrigger`只能挂路由事件(RoutedEvent)，内部只能放动作(BeginStoryboard等)不能放Setter；普通CLR事件触发不了
15. DataTemplate里的`x:Name`元素注册在模板自己的名称域，后台`this.名称`访问不到，需用`FrameworkTemplate.FindName`或改用绑定
16. `TemplateBinding`仅限ControlTemplate内使用、仅单向且不支持转换器；需要双向/转换时用`{Binding RelativeSource={RelativeSource TemplatedParent}, Path=xxx}`
17. 绑定失败默认静默：UI无提示，只有VS输出窗口有绑定错误日志；排查时给绑定加`diag:PresentationTraceSources.TraceLevel="High"`
18. 集合元素属性变了UI不刷新：元素类没实现INotifyPropertyChanged；集合增删项UI不刷新：没用`ObservableCollection<T>`或没设`ItemsSource`
19. 动画`FillBehavior="HoldEnd"`会让属性值被动画"占住"，之后代码赋值无效，需`storyboard.Remove()`或`FillBehavior="Stop"`
20. UI线程阻塞整个界面卡死：耗时操作放`async/await`或Task.Run，回UI线程更新绑定数据(依赖属性通知跨线程需冻结/Dispatcher)
