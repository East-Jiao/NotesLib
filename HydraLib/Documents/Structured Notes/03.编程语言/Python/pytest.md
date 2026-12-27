# pytest
pytest 是 Python 生态中最主流的自动化测试框架，专为单元测试、接口测试、UI 测试设计。相比 Python 内置的 unittest：
- **语法简洁**：无需继承类、无需模板代码，一行 `assert` 即可完成断言
- **自动发现**：遵循命名约定自动扫描用例，无需手动注册
- **功能丰富**：断言增强、Fixture 前置/后置、参数化、标记分类、插件生态
- **调试友好**：断言失败时自动输出预期值与实际值的详细对比
- **兼容 unittest**：可直接运行 unittest 写的用例，迁移成本低

## 安装与验证

```bash
pip install pytest
pytest --version
```

## 命名约定
pytest 按以下约定自动收集用例，不遵守则收集不到：

|  类型  |             规则              |              正确示例               |
| :--: | :-------------------------: | :-----------------------------: |
| 测试文件 |  以 `test_` 开头 或 `_test` 结尾  | `test_login.py`、`login_test.py` |
| 测试类  | 以 `Test` 开头，且不能有 `__init__` |           `TestLogin`           |
| 测试函数 |        以 `test_` 开头         |     `test_login_success()`      |

## 运行 pytest

```bash
pytest                # 运行当前目录所有用例
pytest test_demo.py   # 运行指定文件
pytest tests/ -v -s   # 运行目录，显示详细结果和 print 输出
```

### 常用命令行参数
| 参数                | 作用                                               |
| :---------------- | :----------------------------------------------- |
| `-v`              | 显示每个用例的完整名称和结果                                   |
| `-s`              | 显示用例中的 `print` 输出（关闭输出捕获）                        |
| `-q`              | 精简输出                                             |
| `-x`              | 遇到第一个失败即停止                                       |
| `--maxfail=n`     | 累计 n 个失败后停止                                      |
| `-k "add or sub"` | 按关键字表达式筛选用例（支持 `not`、`and`、`or`）                 |
| `-m smoke`        | 只运行标记为 `smoke` 的用例（支持表达式 `"smoke and not slow"`） |
| `--lf`            | 只重跑上次失败的用例（无失败则全部运行）                             |
| `--ff`            | 全部运行，但上次失败的用例优先                                  |
| `--durations=10`  | 显示最慢的 10 个用例，定位性能瓶颈                              |
| `--tb=short`      | 简化失败回溯信息（`auto/long/short/line/native/no`）       |
| `-rA`             | 显示所有用例结果的简短总结（`f`失败 `E`错误 `s`跳过 `x`预期失败 `p`通过）   |
| `--collect-only`  | 只收集用例不执行，检查用例是否被发现                               |
| `--ignore=path`   | 收集时忽略指定路径                                        |
| `--setup-show`    | 显示 fixture 的初始化过程，调试前后置逻辑                        |
| `--pdb`           | 失败时进入交互式调试器                                      |

### 退出码
| 退出码 | 含义 |
| :---: | :--- |
| 0 | 全部用例通过 |
| 1 | 有用例失败 |
| 2 | 执行被中断（Ctrl+C） |
| 3 | 内部错误 |
| 4 | 命令行使用错误 |
| 5 | 未收集到任何用例 |

## 断言 assert
pytest 对 Python 原生 `assert` 做了增强：失败时自动输出**预期值与实际值的对比**，无需额外判断逻辑
```python
def test_user_info():
    user = {"name": "张三", "age": 20}
    assert user["age"] == 18, f"预期年龄18，实际{user['age']}"
# 失败输出: AssertionError: 预期年龄18，实际20
#         assert 20 == 18
```

### 常用断言场景
| 场景 | 写法 |
| :--- | :--- |
| 相等/不相等 | `assert a == b` / `assert a != b` |
| 包含/不包含 | `assert "py" in s` / `assert 4 not in list1` / `assert "key" in dict1` |
| 布尔判断 | `assert flag` / `assert not flag` |
| 数值比较 | `assert num > 90` |
| 为空判断 | `assert not data` / `assert data == []` |
| 类型判断 | `assert isinstance(obj, dict)` |

### 异常断言 pytest.raises
```python
import pytest

def divide(a, b):
    return a / b

def test_divide_by_zero():
    with pytest.raises(ZeroDivisionError):
        divide(1, 0)

def test_error_message():
    with pytest.raises(ValueError, match="非法输入"):  # match 校验异常消息
        raise ValueError("非法输入")
```

### 浮点数比较 pytest.approx
```python
def test_float():
    assert (0.1 + 0.2) == pytest.approx(0.3)  # 避免浮点精度问题
```

## 测试标记 mark
用 `@pytest.mark.xxx` 给用例打标签，实现**分类执行、条件跳过**。

### 内置标记
| 标记 | 作用 | 示例 |
| :--- | :--- | :--- |
| `@pytest.mark.skip` | 无条件跳过 | `@pytest.mark.skip(reason="功能未实现")` |
| `@pytest.mark.skipif` | 满足条件则跳过 | `@pytest.mark.skipif(sys.version_info < (3,10), reason="需要Python3.10+")` |
| `@pytest.mark.xfail` | 预期失败（用例失败不计入失败数） | `@pytest.mark.xfail(reason="已知bug", strict=True)` |
| `@pytest.mark.parametrize` | 参数化，批量生成用例 | 见下文 |
| `@pytest.mark.usefixtures` | 用例强制使用某 fixture，无需传参 | `@pytest.mark.usefixtures("init_db")` |

模块内所有用例统一标记：
```python
pytestmark = pytest.mark.smoke  # 写在模块顶层
```

### 自定义标记
```python
@pytest.mark.smoke      # 冒烟用例
def test_login():
    assert True

@pytest.mark.slow       # 慢速用例
def test_heavy():
    ...
```

```bash
pytest -m smoke                 # 只跑冒烟
pytest -m "smoke and not slow"  # 组合表达式
pytest --markers                # 查看所有已注册标记
```
未注册的标记会触发 warning，建议在配置文件注册（见下文）。

## 参数化 Parametrize
同一段测试逻辑跑多组数据，避免重复写用例：
```python
import pytest

@pytest.mark.parametrize("a, b, expected", [
    (1, 2, 3),
    (4, 5, 9),
    (10, 20, 30),
])
def test_add(a, b, expected):
    assert a + b == expected
# 自动生成 3 个用例
```

### 进阶用法
- **单参数**：`@pytest.mark.parametrize("username", ["alice", "bob"])`
- **自定义用例 id**：`@pytest.mark.parametrize("a", [1, 2], ids=["case1", "case2"])`，或 `pytest.param(1, id="case1")`，失败时按 id 精确定位
- **堆叠多个装饰器**：效果为参数**笛卡尔积**，例如两层循环
- **模块级参数化**：`pytestmark = pytest.mark.parametrize("db", ["mysql", "sqlite"])`，模块内每个用例都跑两组数据
- **参数传给 fixture**：`@pytest.mark.parametrize("db", ["mysql", "sqlite"], indirect=True)`，配合 `def db(request): request.param` 使用

## Fixture 固件
pytest 最核心的特性，替代传统 `setUp/tearDown`，实现灵活的**前置/后置操作**（初始化数据、连接数据库、启动浏览器等）
用法：直接写在测试函数参数里，pytest 自动注入
```python
import pytest

@pytest.fixture
def init_data():
    print("\n前置操作：初始化测试数据")
    data = [1, 2, 3]
    yield data            # yield 返回值给用例
    print("\n后置操作：清理测试数据")  # yield 之后是后置代码，用例结束后执行

def test_use_data(init_data):
    assert len(init_data) == 3
```

### scope 作用域
fixture 每个作用域只执行一次，节省重复创建的开销：

| 作用域 | 执行时机 | 适用场景 |
| :---: | :--- | :--- |
| `function`（默认） | 每个用例执行一次 | 独立数据、普通临时对象 |
| `class` | 每个测试类执行一次 | 类内共享资源 |
| `module` | 每个测试文件执行一次 | 模块级数据库连接 |
| `package` | 每个包执行一次 | 包级资源 |
| `session` | 整个测试会话只执行一次 | 全局连接、登录 token |

```python
@pytest.fixture(scope="module")
def db_conn():
    conn = create_connection()
    yield conn
    conn.close()
```

### 其他常用参数
- `autouse=True`：所有用例自动使用，无需声明参数
- `params=[...]`：fixture 本身参数化，`request.param`取当前参数
- `ids=[...]`：配合 `params` 指定用例 id
- `name="xxx"`：给fixture设置别名，后续调用只能用别名
### fixture 依赖
fixture 可以调用其他 fixture：
```python
@pytest.fixture
def user_token(login_user):   # 依赖 login_user fixture
    return login_user["token"]
```

### 内置常用 fixture
| fixture       | 作用                                                                                                      |
| :------------ | :------------------------------------------------------------------------------------------------------ |
| `tmp_path`    | 每个用例独立的临时目录（`pathlib.Path` 对象），用完自动清理                                                                   |
| `capsys`      | 捕获 `print`/stdout/stderr 输出，用于断言输出内容                                                                    |
| `monkeypatch` | 动态修改属性/环境变量/函数，测试结束后自动还原                                                                                |
| `request`     | 访问用例上下文：`request.param`（fixture参数）、`request.module`（所在模块）、`request.getfixturevalue("name")`（按名取fixture） |
以上内置fixture测试函数直接写参数名字就可以拿来用

## conftest.py
存放跨文件共享的 fixture、钩子、插件配置的文件，pytest 自动加载，无需 import。
```text
tests/
├── conftest.py          # 所有子目录共享
├── test_login.py
└── api/
    ├── conftest.py      # 仅 api/ 目录内共享
    └── test_order.py
```
目录层级越深的 conftest.py 优先级越高，同名 fixture 由最近的覆盖。

## 配置文件
pytest.ini（旧项目常用）：
```ini
[pytest]
addopts = -v -s --html=report.html          ; 默认附加的命令行参数
testpaths = tests                           ; 指定搜索目录
markers =
    smoke: 冒烟测试用例
    slow: 慢速用例
filterwarnings =
    ignore::DeprecationWarning              ; 忽略弃用警告
norecursedirs = venv .git node_modules      ; 收集时跳过目录
```
pyproject.toml（新项目常用）：
```toml
[tool.pytest.ini_options]
addopts = "-v -s"
testpaths = ["tests"]
markers = ["smoke: 冒烟测试", "slow: 慢速用例"]
```

## 拓展插件
统一安装：
```bash
pip install pytest-html pytest-xdist pytest-ordering pytest-rerunfailures
```

### pytest-html — HTML 测试报告
将结果生成可视化 HTML 报告，含用例明细、耗时、失败截图附件、环境信息。
```bash
pytest --html=report.html --self-contained-html
```
- `--html=report.html`：生成报告文件
- `--self-contained-html`：CSS/JS 内嵌到单个 HTML 文件，方便直接分享（默认外链样式，需带 assets 目录）

自定义报告标题（conftest.py 中）：
```python
def pytest_html_report_title(report):
    report.title = "我的自动化测试报告"
```
自定义样式：`pytest --css=style.css --html=report.html`；环境信息区由 pytest-metadata 插件提供（`pip install pytest-metadata`）。

### pytest-xdist — 并行/分布式执行
多进程同时跑用例，大幅缩短执行时间（多核 CPU 场景）。
```bash
pytest -n auto              # 自动使用 CPU 核心数
pytest -n 4                 # 指定 4 个进程
pytest -n 2 --dist=loadscope  # 同一模块的用例分到同一进程，避免共享资源冲突
```
- `--dist=loadscope`：按模块分组分发（默认 `load`，逐个分配）
- 注意：并行时 `print` 输出混杂，调试建议先单进程；与 `--pdb` 不兼容
- 与 pytest-rerunfailures 配合可重试崩溃的用例

### pytest-ordering — 用例执行顺序
控制用例执行先后（默认按文件内定义顺序执行）。**官方建议用例间不要有依赖顺序，必要时才用**。
```python
import pytest

@pytest.mark.run(order=1)   # 最先执行
def test_login():
    ...

@pytest.mark.run(order=2)
def test_create_order():
    ...

@pytest.mark.run(order=-1)  # 最后执行
def test_cleanup():
    ...
```
也支持简写：`@pytest.mark.first`、`@pytest.mark.second`、`@pytest.mark.last`。未标 order 的用例在标有序号的用例之后执行。若使用维护更活跃的 fork 版本 `pytest-order`，装饰器写法为 `@pytest.mark.order(1)`。

### pytest-rerunfailures — 失败用例自动重试
针对偶发性失败（网络抖动、接口超时）自动重跑，提升稳定性。
```bash
pytest --reruns=3            # 每个失败用例最多重试 3 次
pytest --reruns=3 --reruns-delay=2   # 每次重试前等待 2 秒
```

只对指定用例重试（覆盖命令行配置）：
```python
@pytest.mark.flaky(reruns=5, reruns_delay=1)
def test_flaky_api():
    ...
```
优先级：**标记 > 命令行 > 配置文件**。注意：不能与 `--pdb` 同用；重试仍失败才算失败。

其他常用插件补充：`pytest-cov`（代码覆盖率，`pytest --cov=src --cov-report=html`）、`allure-pytest`（生成 Allure 美观报告）。

## 速查表
| 需求 | 命令 |
| :--- | :--- |
| 跑全部并显示详细结果 | `pytest -v` |
| 第一个失败就停 | `pytest -x` |
| 只跑登录相关用例 | `pytest -k "login"` |
| 只跑冒烟用例 | `pytest -m smoke` |
| 重跑上次失败 | `pytest --lf` |
| 显示最慢的用例 | `pytest --durations=10` |
| 并行执行 | `pytest -n auto` |
| 生成 HTML 报告 | `pytest --html=report.html --self-contained-html` |
| 失败自动重试 3 次 | `pytest --reruns=3` |
| 覆盖率报告 | `pytest --cov=src --cov-report=html` |
