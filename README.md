# 南开选课规划器 · NKU Course Planner

[在线排课](https://pongdehao-blip.github.io/NKU-Course-Planner/) · [下载离线版](https://github.com/pongdehao-blip/NKU-Course-Planner/releases/latest) · [反馈问题](https://github.com/pongdehao-blip/NKU-Course-Planner/issues) · [版本记录](CHANGELOG.md)

南开大学学生制作的非官方选课辅助工具。先按课程名、教师、校区、时段等条件筛选，再把教学班拖到课表里。所有正式时段会一起填入，待定安排单独列出。实际选课、名额和最终安排以学校教务系统为准。

![桌面工作台示例，使用测试教学班展示排课效果](preview.png)

## 规划与备份

- 用全学期、指定周和列表视图核对单双周、分段教学及冲突。遇到冲突可先保留两门课，再做取舍。
- 收藏备选班、锁定已选班，为课程填写优先级和备注。复制方案后调整，再并排比较学分及安排。
- 按需启用物理学培养方案，查看第 4 学期推荐课程和必修覆盖。移动端用导航栏切换工作区，点「＋」排课。
- 方案自动保存在当前浏览器的 localStorage。用 PNG 分享课表、CSV 整理课程、JSON 备份全部方案。JSON 和 CSV 可能包含个人备注。

**从 V2.0 迁移**　在[原站](https://nku-course-planner-2027.beneficialmarigold129.chatgpt.site)打开「备份 / 导出 → 导出 JSON 备份」，到新站选择「导入 JSON 备份」并确认恢复。恢复会替换当前方案，已有内容请先导出。换设备、切换本地端口或清理浏览器前也建议备份。

## 课程覆盖

2026–2027 学年春季学期，更新于 2026-12-23。共 1250 个教学班。

| PHYS | UPEC | IPTD | PETD | MATH | CHEM | STAT |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 103 | 468 | 142 | 288 | 64 | 160 | 25 |

资料来自本学期选课手册、教务选课列表和物理学专业培养方案可见部分。部分代码或学分按同名课程匹配，缺项可在课程详情中补录。教学班信息请按选课序号核实。

## 双击离线使用

从 [Release](https://github.com/pongdehao-blip/NKU-Course-Planner/releases/latest) 下载 NKU-Course-Planner-offline.html，或由同学直接转发这个文件。用电脑上的 Chrome 打开即可排课。课程库和培养方案均已内嵌。移动文件或更换浏览器前，请导出 JSON，浏览器对本地文件的保存行为可能不同。

维护者更新数据后运行 `python3 scripts/standalone.py`，将仓库上级目录中的新 HTML 与 ZIP 一起附在 Release。

## 本地运行

在仓库根目录或离线包解压目录运行以下命令，然后访问 [localhost:8000](http://localhost:8000)。Windows 可将 python3 换为 py。按 Ctrl+C 停止服务。

```sh
python3 -m http.server 8000 --directory docs --bind 127.0.0.1
```

网页运行只需浏览器和静态 HTTP 服务。docs/ 包含页面、样式、交互脚本 app.js、排课逻辑 model.mjs 和两份 JSON。scripts/ 提供 Python 3 维护工具，tests/ 使用 Node.js 内置断言。

## 更新课程和发布

1. 在仓库外保留新选课手册和原始资料。按现有字段更新 docs/courses.json，保持同一教学班的 key 稳定。正式安排写入 sessions，逐项列出 weeks，待定项写入 pending。按需更新 docs/curriculum.json。
2. 运行下方差异检查，逐班核对增删和变化字段。跨学期时同步更新页面学期、帮助信息、存储键和备份学期校验，避免序号复用。根据核对结果更新测试中的数量及样例。
3. 运行模型测试，浏览器复查拖拽、冲突、恢复与导出。更新本页覆盖表、日期和 CHANGELOG.md。检查暂存清单和远端后提交。

```sh
python3 scripts/diff.py
node tests/model.test.mjs
git add .
git diff --cached --stat
git remote -v
git commit -m "update courses and planner"
git push origin main
```

首次配置在 Settings → Pages 选择 Deploy from a branch、main、/docs，开启 Enforce HTTPS。以后推送由 Pages 自动部署。在 Actions 确认部署成功，打开在线版核对教学班数量和一门变更课程。

数据纠错和小修复递增 PATCH，新增功能或开课单位递增 MINOR，重大架构或交互重构递增 MAJOR。发布时在 CHANGELOG.md 顶部沿用版本标题格式，写明在线链接、启动和迁移步骤。运行 `python3 scripts/package.py` 在仓库上级目录生成离线包。用对应版本号执行 `git tag -a v2.1.0 -m "v2.1.0"` 和 `git push origin v2.1.0`，在 Releases 选择该标签、填写本版说明并附上 ZIP。

## 贡献与许可

欢迎提交 Issue 或 Pull Request。课程纠错请附学期、开课单位、选课序号、手册页码及修正值。功能问题请附复现步骤和浏览器版本。请隐去身份信息，保留个人课表和原始教务截图在本机。

原创代码采用 [MIT](LICENSE)。课程数据、培养方案及第三方资料的权利归各自权利人，供个人学习与选课参考，另行使用请核对原始资料授权。
