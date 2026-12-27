# Application类
WPF程序全局入口，对应App.xaml，每个进程只有一个实例，通过静态属性`Application.Current`在任何地方访问

### 常用成员
1. `Application.Current`：静态属性，获取当前应用实例；配合`MainWindow`拿到主窗口、`Windows`拿到所有打开窗口的集合
2. `MainWindow`：主窗口引用，第一个实例化的窗口自动成为主窗口，也可手动赋值
3. `Shutdown()`：主动退出程序；配合`ShutdownMode="OnExplicitShutdown"`使用
4. `Properties`：字典`Properties["key"]`，跨窗口存全局小数据(推荐改用DI单例服务)
5. `Resources`：全局资源字典，运行时`Current.TryFindResource("key")`取资源
6. `Dispatcher`：UI线程调度器，`Application.Current.Dispatcher`在ViewModel/服务里最常用

### 核心事件(App.xaml.cs中重写或挂接)
1. `OnStartup(StartupEventArgs e)`：启动，DI容器装配在`base.OnStartup(e)`后写
2. `OnExit(ExitEventArgs e)`：正常退出，保存配置/释放资源
3. `DispatcherUnhandledException`：未捕获UI线程异常兜底，`e.Handled = true`阻止崩溃并记录日志
4. `SessionEnding`：系统关机/注销前触发，可`e.Cancel`暂时阻止

```csharp
public partial class App : Application
{
    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);
        DispatcherUnhandledException += (s, args) =>
        {
            MessageBox.Show($"程序异常：{args.Exception.Message}");
            args.Handled = true;
        };
    }
}
```


# Window类
对应`<Window>`标签的窗口类，所有窗口的基类

### 显示与关闭方法
1. `Show()`：非模态显示，立即返回，可同时打开多个、可切换
2. `ShowDialog()`：模态显示，阻塞调用方直到窗口关闭，返回`bool?`(DialogResult)；**必须设置Owner**，否则窗口不跟随主窗口且可能藏在主窗口后面
3. `Hide()`：隐藏不销毁，`Show()`可再显示，状态保留
4. `Close()`：真正关闭，触发Closing/Closed，关闭后不能再Show
5. `Activate()`：把窗口带到前台并激活

```csharp
// ShowDialog标准用法：子窗口OK按钮里 this.DialogResult = true;
var dlg = new EditWindow { Owner = this };
dlg.DataContext = vm;
if (dlg.ShowDialog() == true)
{
    // 用户点了确定，读取vm中的结果
}
```

### 窗口间传值方式对比
|       方式       |        场景        |
| :--------------: | :----------------: |
| 构造函数传参     | 简单一次性传值     |
| 公开属性/方法     | ShowDialog回传结果 |
| 共享ViewModel   | 多窗口同一数据源     |
| Messenger消息   | ViewModel间解耦通信 |


# Dispatcher与UI线程
WPF控件是线程亲和的(DependencyObject)：**只有创建控件的UI线程才能访问它**，后台线程直接改控件抛`InvalidOperationException`

### 三种调度方法
1. `Dispatcher.Invoke(Action)`：同步执行，调用线程阻塞等UI线程做完，容易死锁慎用
2. `Dispatcher.BeginInvoke(Delegate)`：异步排队，立即返回
3. `Dispatcher.InvokeAsync(Action)`：现代推荐写法，返回值可`await`

```csharp
// 后台线程更新UI
Task.Run(() =>
{
    var result = HeavyWork();
    Application.Current.Dispatcher.InvokeAsync(() =>
        statusText.Text = result);          // 回到UI线程
});

// 优先写法：async/await的续体自动回到UI线程，根本不用Dispatcher
private async void Button_Click(object sender, RoutedEventArgs e)
{
    var result = await Task.Run(HeavyWork); // 线程池执行
    statusText.Text = result;               // 已回到UI线程，安全
}
```

### 要点
1. `DispatcherPriority`队列优先级：Send(最高) > Normal(默认) > DataBind > Render > Loaded > Input > Background > SystemIdle > Inactive；后台初始化大量数据用`ApplicationIdle`不卡界面
2. `CheckAccess()`返回当前线程是否UI线程；`VerifyAccess()`不满足直接抛异常
3. 若使用了`ConfigureAwait(false)`，续体到了线程池，改UI前必须再`Dispatcher.InvokeAsync`
4. `Freezable`对象(画刷、几何)调用`Freeze()`后变只读可跨线程共享，免调度


# DispatcherTimer
UI线程定时器，Tick事件直接在UI线程触发，改控件无需任何调度

```csharp
var timer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(1) };
timer.Tick += (s, e) => clock.Text = DateTime.Now.ToString("HH:mm:ss");
timer.Start();   // 停止用 timer.Stop()
```
1. 适合UI刷新(时钟、倒计时、轮播)；Tick不在独立线程，**回调里耗时操作会卡界面**
2. 精度受消息泵影响，毫秒级高精度计时用`System.Diagnostics.Stopwatch`
3. `System.Timers.Timer`/`Threading.Timer`在线程池触发，更新UI仍需Dispatcher，一般只用于后台任务


# MessageBox与文件对话框
### MessageBox消息框
```csharp
MessageBoxResult r = MessageBox.Show("确定删除？", "确认",
    MessageBoxButton.YesNo, MessageBoxImage.Question, MessageBoxResult.No);
if (r == MessageBoxResult.Yes) { /* ... */ }
```
按钮组合：OK、OKCancel、YesNo、YesNoCancel、AbortRetryIgnore；图标：None/Error/Warning/Information/Question

### 打开/保存文件(Microsoft.Win32命名空间)
```csharp
var dlg = new OpenFileDialog
{
    Title = "选择图片",
    Filter = "图片|*.png;*.jpg;*.jpeg|所有文件|*.*",
    Multiselect = true,          // 多选，结果在FileNames
    CheckFileExists = true,
    RestoreDirectory = true
};
if (dlg.ShowDialog() == true)
    foreach (var file in dlg.FileNames) { /* ... */ }
```
1. `Filter`格式："显示名|*.扩展名"，多组分隔用`|`，一组多个扩展名用`;`
2. `SaveFileDialog`常用：`OverwritePrompt`覆盖确认(默认true)、`AddExtension`自动补后缀、`FileName`初值
3. .NET 8+新增`OpenFolderDialog`选文件夹，`FolderName`属性返回所选目录(旧版需借WinForms的FolderBrowserDialog)


# `ObservableCollection<T>`
WPF集合绑定的标配：实现`INotifyCollectionChanged`，**Add/Remove/Clear等集合变动自动刷新UI**，直接赋给ItemsSource即可

```csharp
public ObservableCollection<User> Users { get; } = new();
Users.Add(new User("张三"));     // UI立即出现
Users.Remove(user);              // UI立即移除
Users.Clear();
```

### 三个必须知道的坑
1. **元素属性变化不归它管**：集合内对象的属性改了UI不刷新，元素类要自己实现INotifyPropertyChanged(或继承ObservableObject)
2. **整个属性被替换不通知**：`Users = new ObservableCollection<T>(newList)`只是改引用，属性本身需带变更通知才能刷新
3. **批量加载慢**：逐条Add每条都触发通知渲染；先`new ObservableCollection<T>(list)`一次性构造，或继承它封装AddRange并挂起通知：
```csharp
public class BulkObservableCollection<T> : ObservableCollection<T>
{
    private bool suppress;
    public void AddRange(IEnumerable<T> items)
    {
        suppress = true;
        foreach (var i in items) Add(i);
        suppress = false;
        OnCollectionChanged(new NotifyCollectionChangedEventArgs(NotifyCollectionChangedAction.Reset));
    }
    protected override void OnCollectionChanged(NotifyCollectionChangedEventArgs e)
    {
        if (!suppress) base.OnCollectionChanged(e);  // 重写必须调用base
    }
}
```


# ICollectionView集合视图
绑定到ItemsSource的集合背后都有一个"视图"层负责排序、筛选、分组、当前项管理；默认视图通过`CollectionViewSource.GetDefaultView()`获取

```csharp
var view = CollectionViewSource.GetDefaultView(Users);   // 同一集合所有绑定共享同一默认视图
view.Filter = o => o is User u && u.Age >= 18;           // 筛选，设null取消
view.SortDescriptions.Add(new SortDescription("Name", ListSortDirection.Ascending));
view.GroupDescriptions.Add(new PropertyGroupDescription("Department"));
view.Refresh();   // 修改Filter内部逻辑后手动刷新(排序/分组属性变更自动生效)
```
1. 同一集合实例的默认视图全局唯一：一个控件改Filter，所有绑定它的控件同步变化——想让两个列表不同视图，用`new CollectionViewSource{Source=...}.View`各自创建
2. 当前项跟踪：`view.MoveCurrentTo(item)`、`view.CurrentItem`，ListBox单选与它双向同步
3. 大集合动态筛选用`ICollectionViewLiveShaping`(`IsLiveFilteringEnabled = true`)避免每次Refresh全量重算
4. 修改集合前后用`view.DeferRefresh()`包裹可合并为一次刷新


# Clipboard剪贴板
静态类，必须在STA线程(UI线程)调用
```csharp
Clipboard.SetText("复制的文本");          // 读取：Clipboard.GetText()
Clipboard.SetImage(bitmapSource);          // 读取：Clipboard.GetImage()
Clipboard.SetFileDropList(fileList);       // 文件列表，资源管理器粘贴有效
if (Clipboard.ContainsText()) { /* 先判断再取 */ }
Clipboard.Clear();
```
跨线程访问剪贴板会抛异常，需先`Dispatcher.Invoke`到UI线程


# VisualTreeHelper与LogicalTreeHelper
遍历两种树的静态工具类，写附加行为、自动化测试、自定义控件必会

```csharp
// 向上找指定类型祖先(如从模板内部元素找到Window)
public static T? FindAncestor<T>(this DependencyObject? current) where T : DependencyObject
{
    while (current is not null)
    {
        if (current is T hit) return hit;
        current = current is Visual or Visual3D
            ? VisualTreeHelper.GetParent(current)
            : LogicalTreeHelper.GetParent(current);
    }
    return null;
}

// 遍历子元素
int count = VisualTreeHelper.GetChildrenCount(parent);
for (int i = 0; i < count; i++)
{
    var child = VisualTreeHelper.GetChild(parent, i);   // DependencyObject
}
```
1. 路由事件`e.OriginalSource`通常在模板深处，用`FindAncestor<T>`定位真正的业务控件
2. `LogicalTreeHelper.FindLogicalNode(root, "name")`按名称找元素；`GetParent/GetChildren`走逻辑树
3. 调试利器：VS调试时打开"实时可视化树(Live Visual Tree)"窗口，运行中实时看树结构与属性


# BitmapImage图片类
代码中加载图片的标准类，比XAML的`Source="path"`更可控
```csharp
var bmp = new BitmapImage();
bmp.BeginInit();
bmp.UriSource = new Uri("pack://application:,,,/Images/logo.png");  // 资源图片
bmp.CacheOption = BitmapCacheOption.OnLoad;   // 立即加载入内存，加载后可关文件/删文件
bmp.DecodePixelWidth = 200;                    // 按需解码缩图，大图列表必备，内存降一个量级
bmp.EndInit();
imgControl.Source = bmp;
```
1. 路径形式：资源`pack://application:,,,/程序集;component/路径`；本地文件`new Uri(path)`；`BitmapCacheOption.OnLoad`不写的话文件被占用无法移动删除
2. 列表中显示大量图片必须设`DecodePixelWidth/Height`(只要缩略图就别解全图)


# Freezable冻结对象
画刷、几何、动画等Freezable对象可"冻结"为只读：不可再改、GC不追踪、可跨线程访问、性能更高
```csharp
var brush = new SolidColorBrush(Color.FromRgb(0x33, 0x66, 0x99));
if (brush.CanFreeze) brush.Freeze();   // 冻结后Background=它可任意线程使用
```
样式/模板里的资源画刷默认就会被冻结，这是XAML资源比代码new画刷快的原因之一；需要频繁改色就别冻结


# 参考链接
- [Application类 - .NET API](https://learn.microsoft.com/zh-cn/dotnet/api/system.windows.application)
- [Window类 - .NET API](https://learn.microsoft.com/zh-cn/dotnet/api/system.windows.window)
- [Dispatcher.BeginInvoke - .NET API](https://learn.microsoft.com/en-us/dotnet/api/system.windows.threading.dispatcher.begininvoke)
- [Dispatcher.Invoke - .NET API](https://learn.microsoft.com/en-us/dotnet/api/system.windows.threading.dispatcher.invoke)
- [DispatcherTimer - .NET API](https://learn.microsoft.com/zh-cn/dotnet/api/system.windows.threading.dispatchertimer)
- [`ObservableCollection<T>` - .NET API](https://learn.microsoft.com/zh-cn/dotnet/api/system.collections.objectmodel.observablecollection-1)
- [集合绑定与ICollectionView - WPF | Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/api/system.windows.data.icollectionview)
- [BitmapImage - .NET API](https://learn.microsoft.com/zh-cn/dotnet/api/system.windows.media.imaging.bitmapimage)
- [Freezable对象概述 - WPF | Microsoft Learn](https://learn.microsoft.com/zh-cn/dotnet/desktop/wpf/advanced/freezable-objects-overview)
- [WPF线程模型 - Microsoft Learn](https://learn.microsoft.com/zh-cn/dotnet/desktop/wpf/advanced/threading-model)
