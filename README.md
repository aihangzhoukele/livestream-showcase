# 直播展示工作台

**AI杭州可乐**

合集共 15 项，包括 10 个离线工具、3 个独立模块、1 款游戏和 1 个教师工作台。每个目录的 README 都包含操作示例、依赖、测试状态与功能边界。各目录独立运行，不需要统一的桌面启动器。

## 游戏与教学

| 项目 | 用途 | 运行方式 |
|---|---|---|
| [咩咩牧场](projects/flock/README.md) | 九关原创三张配对游戏，支持撤回、提示、洗牌和续玩 | 解压后打开 `projects/flock/index.html`，可选构建 macOS 版 |
| [知序 · 教师工作台](projects/teacher-desk/README.md) | 管理班级与课表，备课、批卷、整理错题和导出课件 | 基于 v1.0.1 的本地版，需 Node.js 和 npm，AI 功能可选 |

## 浏览器工具

保留同一目录内的脚本与样式，用浏览器打开对应的 `index.html`。页面使用虚构示例，离线处理输入。

| 工具与说明 | 用途 |
|---|---|
| [AI 晨报](projects/ai-brief/README.md) | 按整行去重，将带网址的消息和待补来源的消息分开。 |
| [模型榜单](projects/model-ranking/README.md) | 按输入分数从高到低排序，显示并列名次和最高、最低分之差。 |
| [爆款选题](projects/topic-finder/README.md) | 在样本中筛选近 3 天、粉丝不超过 3 万的条目，按本次点赞与常态点赞的比值取前三。 |
| [发片检查](projects/video-checklist/README.md) | 核对标题、封面、开场、证据、字幕、预览、授权七项文字材料。 |
| [公众号写作](projects/article-draft/README.md) | 将标题和素材分成摘要、正文段落与发稿前提示。 |
| [小红书笔记](projects/note-planner/README.md) | 用首行生成封面文案，按后续各行安排图文页和编号正文。 |
| [飞书群报](projects/group-digest/README.md) | 按关键词把去重后的消息分到进度、待办、风险和其他四类。 |
| [招聘初筛](projects/job-keywords/README.md) | 逐项对照岗位关键词与经历，列出已提及、待核实内容和面试追问。 |
| [简历工坊](projects/resume-organizer/README.md) | 把履历素材分为职业方向、项目经历、含数字的成果线索和待补材料。 |
| [直播提词器](projects/teleprompter/README.md) | 滚动阅读、镜像、调速与临时编辑。 |

## 独立模块

| 模块与说明 | 提供的功能 | 实测环境 |
|---|---|---|
| [瓷源](projects/ciyuan/README.md) | 陶瓷图录文字复核线索 | Node.js 22 |
| [衡见财务](projects/finance-summary/README.md) | 按日期、部门汇总收支 | Node.js 22 |
| [直播展示路径计算](projects/launcher-paths/README.md) | 推导应用路径，不访问真实桌面 | macOS、Swift 和 Foundation |

## 署名与许可

本项目由 AI杭州可乐 整理。各项目的参考来源见相应说明与源码。本仓库未指定新的软件许可证，已有第三方署名与许可各自保留。联系二维码仅供添加微信好友。

## 联系 AI杭州可乐

<img src="assets/wechat.png" width="356" alt="AI杭州可乐的微信加好友二维码">
