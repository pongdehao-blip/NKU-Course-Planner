# 更新记录

## v2.1.0 · 2026-12-23

- 从 V2.0 共享版迁出独立静态站，支持 GitHub Pages 子路径和本地离线运行。
- 沿用七个开课单位的 1250 个教学班、可选物理学培养方案和旧版 JSON 备份格式。
- 提供课程差异检查、模型测试、离线打包脚本和维护说明。

[访问选课规划器](https://pongdehao-blip.github.io/NKU-Course-Planner/)

离线使用时，解压附件并在含 docs 的目录运行 `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`，Windows 可将 python3 换为 py。浏览器打开 http://localhost:8000 。

迁移时，在[原网站](https://nku-course-planner-2027.beneficialmarigold129.chatgpt.site)的「备份 / 导出」中导出 JSON，在新站同一菜单导入并确认恢复。恢复会替换当前方案，请先备份新站已有内容。
