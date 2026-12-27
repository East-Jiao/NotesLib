
## 1. Git 是什么
Git 是一个**分布式版本控制系统**，由 Linux 之父 Linus Torvalds 在 2005 年开发，用于高效管理项目代码的历史版本。它的核心特点：
- **分布式**：每个开发者的电脑上都有完整的代码仓库，离线也能工作
- **版本控制**：记录每一次代码修改，可随时回退到任意历史版本
- **分支管理**：支持创建独立分支开发新功能，不影响主代码
- **高效**：处理大型项目速度极快，几乎所有操作都在本地完成
## 2. GitHub 是什么
GitHub 是一个**基于 Git 的代码托管平台**，全球最大的开源社区。它提供：
- 远程 Git 仓库托管服务
- 代码协作功能（Pull Request、Code Review）
- 项目管理工具（Issues、Projects、Wiki）
- 社交功能（Star、Fork、Follow）

## 3. 安装与配置
- **Windows**：从[Git 官网](https://git-scm.com/)下载安装包，默认选项安装即可
- **macOS**：安装 Homebrew 后执行`brew install git`
- **Linux(Ubuntu/Debian)**：执行`sudo apt-get install git`
验证安装：打开终端 / 命令提示符，输入`git --version`，显示版本号即成功。

配置你的用户名和邮箱，这些信息会出现在每一次提交记录中：
```bash
# 配置用户名 
git config --global user.name "你的名字" 
# 配置邮箱(使用GitHub注册邮箱)
git config --global user.email "你的邮箱" 
# 查看配置 
git config --list
```

## 4. Git 核心工作原理
Git 有三个核心区域，所有操作都围绕这三个区域展开：
1. **工作区 (Working Directory)**：你电脑上能看到的项目文件夹，直接编辑代码的地方
2. **暂存区 (Staging Area)**：临时存放即将提交的修改的区域
3. **版本库 (Repository)**：Git 保存所有版本历史的地方，位于项目根目录下的`.git`隐藏文件夹
```plaintext
修改文件 → git add → 暂存区 → git commit → 版本库
```

## 5. Git 基本操作

#### 1.初始化仓库
方法一：本地新建仓库
```bash
# 进入工作目录
cd project

# 初始化
git init
```
方法二：克隆远程仓库
```bash
# 克隆GitHub上的仓库到本地 
git clone https://github.com/用户名/仓库名.git 

# 克隆时指定本地文件夹名 
git clone https://github.com/用户名/仓库名.git 本地文件夹名
```

#### 2.查看仓库状态
```bash
# 查看工作区和暂存区的状态
git status

# 简洁版状态显示
git status -s
```

#### 3.添加文件到缓存区
```bash
# 添加单个文件
git add 文件名

# 添加所有修改过的文件
git add .

# 添加指定类型的文件
git add *.js
```

#### 4.提交修改到缓存区
``` bash
# 提交暂存区的所有修改
git commit -m "提交说明"

# 跳过暂存区，直接提交所有已跟踪的文件
git commit -a -m "提交说明"

# 修改最近一次提交的说明
git commit --amend
```

#### 5.查看提交历史
``` bash
# 查看所有提交历史
git log

# 简洁版提交历史
git log --oneline

# 查看指定文件的提交历史
git log 文件名

# 以图形化方式显示分支合并历史
git log --graph --oneline
```

#### 6.撤销操作
``` bash
# 撤销工作区的修改
git checkout -- 文件名

# 撤销暂存区的文件
git reset HEAD 文件名

# 回退到指定版本(--hard会丢弃工作区和暂存区的所有修改！)
git reset --hard 版本号

# 回退到上一个版本
git reset --hard HEAD^

# 回退到上上个版本
git reset --hard HEAD^^
```


## 6. Git 分支管理
分支是 Git 最强大的功能之一，它允许你在不影响主代码的情况下开发新功能、修复 bug。
#### 1.基本分支操作
```bash
# 查看所有本地分支
git branch

# 查看所有远程分支
git branch -r

# 查看所有本地和远程分支
git branch -a

# 创建新分支
git branch 分支名

# 切换到指定分支
git checkout 分支名

# 创建并切换到新分支
git checkout -b 新分支名

# 删除已合并的分支
git branch -d 分支名

# 强制删除未合并的分支
git branch -D 分支名
```

#### 2.合并分支
当你在分支上完成开发后，需要将它合并到主分支(通常是`main`或`master`)
```bash
# 1. 切换到主分支
git checkout main

# 2. 合并指定分支到当前分支
git merge 要合并的分支名
```

#### 3.解决合并冲突
当两个分支修改了同一个文件的同一行时，Git 无法自动合并，会产生冲突。解决步骤：
1. 执行`git status`查看冲突文件
2. 打开冲突文件，找到冲突标记：
```plaintext
<<<<<<< HEAD
主分支的内容
=======
待合并分支的内容
>>>>>>> 待合并分支名
```
3. 手动编辑文件，保留需要的内容，删除冲突标记
4. 执行`git add 冲突文件`标记冲突已解决
5. 执行`git commit`完成合并

## 7. 远程仓库操作
远程仓库是托管在互联网上的 Git 仓库，最常用的就是 GitHub。
#### 1.关联远程仓库
如果是本地新建的仓库，需要先关联远程仓库：
```bash
# 添加远程仓库，origin是远程仓库的默认别名
git remote add origin https://github.com/用户名/仓库名.git

# 查看已关联的远程仓库
git remote -v

# 修改远程仓库地址 
git remote set-url origin 新的远程仓库地址

# 删除远程仓库关联
git remote remove origin
```

#### 2.推送到远程仓库
```bash
# 第一次推送main分支到远程仓库，并设置上游分支
git push -u origin main

# 后续推送
git push

# 推送指定分支到远程仓库
git push origin 分支名

# 删除远程分支
git push origin --delete 远程分支名
```

#### 3.从远程仓库拉取更新
```bash
# 拉取远程仓库的所有更新，但不自动合并
git fetch

# 拉取并自动合并到当前分支
git pull

# 拉取指定远程分支
git pull origin 远程分支名
```

## 8. GitHub 基本使用

### 1. 创建远程仓库
1. 登录 GitHub，点击右上角的 "+" 号，选择 "New repository"
2. 填写仓库名称、描述，选择公开或私有
3. 点击 "Create repository"

### 2. Fork 与 Pull Request
这是 GitHub 上最常用的协作方式：
1. **Fork**：点击别人仓库右上角的 "Fork" 按钮，将仓库复制到你的 GitHub 账号下
2. **克隆**：将你 Fork 后的仓库克隆到本地
3. **开发**：在本地创建新分支，进行修改和提交
4. **推送**：将本地分支推送到你 Fork 后的远程仓库
5. **Pull Request**：在 GitHub 上点击 "New pull request"，选择你修改后的分支，请求原仓库作者合并你的代码

### 3. Issues
Issues 是 GitHub 的项目管理工具，用于：
- 报告 bug
- 提出新功能建议
- 讨论项目相关问题

## 9. 注意事项

### 常见问题
- **忘记提交说明**：执行`git commit --amend`修改最近一次提交的说明
- **提交了不该提交的文件**：先将文件添加到`.gitignore`，然后执行`git rm --cached 文件名`
- **合并冲突**：按照上面的步骤手动解决，不要直接覆盖别人的代码
###  好的习惯
- **频繁提交**：每次完成一个小功能就提交，提交说明要清晰
- **使用分支**：永远不要直接在 main 分支上开发，所有新功能都在新分支上开发
- **先拉取再推送**：每次推送前先执行`git pull`，避免冲突
- **忽略文件**：创建`.gitignore`文件，忽略不需要提交的文件（如 node_modules、.env 等）


## 10. `.gitignore`文件
`.gitignore` 是 Git 仓库根目录下的一个纯文本文件，**用于告诉 Git 哪些文件 / 目录不需要被跟踪和提交**。它能有效过滤掉编译产物、依赖包、本地配置、日志等无关文件，保持仓库的整洁。

基础语法：

|符号|说明|示例|
|---|---|---|
|`#`|注释，整行被忽略|`# 这是注释`|
|空行|无意义，用于分隔不同类别的规则||
|`*`|匹配任意多个字符（不包括路径分隔符`/`）|`*.log` 匹配所有.log 文件|
|`?`|匹配单个字符|`file?.txt` 匹配 file1.txt、fileA.txt|
|`[]`|匹配括号内的任意一个字符|`file[123].txt` 匹配 file1.txt、file2.txt|
|`**`|匹配任意多级目录|`**/node_modules` 匹配所有层级的 node_modules 目录|
|`/`|开头表示只匹配仓库根目录；结尾表示匹配目录|`/build` 只忽略根目录下的 build 文件夹；`dist/` 忽略所有名为 dist 的目录|
|`!`|否定模式，取消忽略某个文件 / 目录|`!important.log` 不忽略 important.log 文件|

常用模板：
``` gitignore
# 系统文件 
.DS_Store Thumbs.db
*.swp 
*.swo 
*~

# 编辑器和IDE
.vscode/
.idea/
*.iml
*.ipr
*.iws
.project
.classpath
.settings/

# 本地配置文件
*.env
*.local
config.local.js
```

Node.js项目额外添加：
```gitignore
# 依赖
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*

# 构建产物
dist/
build/
.next/
nuxt/

# 缓存
.cache/
.eslintcache
```

Python项目额外添加：
```gitignore
# 字节码文件
__pycache__/
*.py[cod]
*$py.class

# 虚拟环境
venv/
env/
.venv/
.env

# 构建产物
build/
dist/
*.egg-info/

# 日志
*.log
```

Java项目额外添加：
```gitignore
# 编译产物
*.class
*.jar
*.war
*.ear
target/
out/

# IDE
.idea/
*.iml
.project
.classpath
.settings/

# 日志
*.log
```

C/C++项目额外添加：
```gitignore
# 编译产物
*.o
*.obj
*.exe
*.dll
*.so
*.dylib
*.a
*.lib

# 构建目录
build/
cmake-build-*/
Debug/
Release/
```

前端项目额外添加：
```girignore
# 依赖
node_modules/

# 构建产物
dist/
build/
.angular/

# 缓存
.cache/
.eslintcache
.stylelintcache

# 本地环境
.env.local 
.env.development.local
.env.production.local
```

**注意**：`.gitignore` 只能忽略**未被跟踪**的文件。如果文件已经被`git add`或`git commit`过，直接添加到`.gitignore`是无效的。
需要先取消跟踪该文件，再提交修改
```bash
# 取消跟踪单个文件
git rm --cached 文件名

# 取消跟踪整个目录
git rm --cached -r 目录名

# 提交修改
git commit -m "忽略不需要的文件"
```

如果你想让所有 Git 仓库都忽略某些文件（比如`.DS_Store`），可以创建一个全局的`.gitignore`文件：
```bash
# 创建全局gitignore文件
touch ~/.gitignore_global

# 配置Git使用这个全局文件
git config --global core.excludesfile ~/.gitignore_global
```
然后在`~/.gitignore_global`中添加你想全局忽略的规则。

`.gitignore` 文件可以放在仓库的任意子目录中，它的规则只作用于当前目录及其子目录。
可以通过以下命令查看哪些文件被忽略了：
```bash
# 查看指定文件是否被忽略
git check-ignore -v 文件名

# 列出所有被忽略的文件
git ls-files --others --ignored --exclude-standard
```

