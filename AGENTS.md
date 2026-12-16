# OwenFX 项目统一开发入口

本文件是 OwenFX 仓库级 AI 开发指令入口，适用于 Codex、其他 AI 编程工具及参与本仓库工作的开发者。开始任务前先阅读本文件，并按任务类型加载对应的正式规范和 Skill。

## 1. 规范优先级

1. 用户在当前任务中最新明确提出的要求与授权。
2. 仓库正式规范及安全、数据保护文件。
3. 当前 `main` 分支的实际源码、数据库结构、接口契约、依赖和测试。
4. 对应的专项 Skill。
5. README、历史说明和其他概述性文档。

- 每次开发任务开始前，阅读 `docs/DEVELOPMENT_GUIDELINES.md`。
- 涉及文章写作或文章系统时，阅读 `docs/ARTICLE-WRITING-GUIDELINES.md` 及 `.agents/skills/owenfx-article-system/SKILL.md`。
- 涉及数据库、Supabase、RLS 或迁移时，阅读 `.agents/skills/owenfx-database-security/SKILL.md` 和相关 `supabase/docs/` 正式文件；涉及 R2 媒体上传、对象路径或 CORS 时，还应阅读 `docs/R2-MEDIA.md`。
- README 仅作项目概览和辅助导航。若 README 与当前源码、正式规范或测试不一致，以实际源码和正式规范为准；不得根据过时 README 推断当前功能、目录、接口或依赖。
- 专项 Skill 是任务执行指引，不得替代或覆盖正式规范。发现源码、正式规范和测试之间存在冲突时，先定位证据并说明，不擅自选择会改变用户行为的规则。

## 2. 项目保护原则

- 先检查当前分支、最新提交、工作区状态、目标页面/组件/API、数据结构、依赖和相关测试，再决定修改方案。
- 修改前列出本次计划修改的文件或范围；只处理用户授权的目标，不顺手重构无关代码。
- 保护现有视觉设计、页面结构、交互、业务逻辑、用户数据、数据库表、历史迁移、有效接口和外部集成。
- 不擅自改变技术架构、存储职责、数据来源或发布流程。
- 不擅自删除数据、数据库对象、媒体对象、用户内容或历史记录；不可逆操作、数据删除、权限扩大和费用支出必须先取得明确授权。
- 不提交真实密钥、Token、私钥、数据库凭据、个人数据、备份或临时调试文件。

## 3. 专项 Skill 选择

根据任务实际内容加载一个或多个适用 Skill；不要为了形式加载无关 Skill。

| Skill | 适用任务 |
| --- | --- |
| `.agents/skills/owenfx-design/SKILL.md` | 视觉设计、页面布局、主题、组件外观、动效和交互设计 |
| `.agents/skills/owenfx-frontend-audit/SKILL.md` | 前端页面、组件、响应式、交互、可访问性和视觉回归审查 |
| `.agents/skills/owenfx-article-system/SKILL.md` | Markdown、富文本编辑器、文章渲染、代码块、草稿、版本和发布 |
| `.agents/skills/owenfx-database-security/SKILL.md` | Supabase、PostgreSQL、RLS、身份权限、API 安全、R2 和数据库迁移 |
| `.agents/skills/owenfx-performance/SKILL.md` | 性能测量、渲染、媒体加载、动画实现和性能回归 |
| `.agents/skills/owenfx-release-check/SKILL.md` | 修改完成后的测试、提交、推送、构建和生产部署核对 |

| `.agents/skills/owenfx-vercel-tooling/SKILL.md` | Speed Insights 真实用户性能分析、Vercel Toolbar 布局/交互/无障碍验收 |
| `.agents/skills/owenfx-unified-language/SKILL.md` | 面向用户/协作者的语言、Git 术语、提交说明和发布报告表达 |

用户只要求审查时，保持只读：不修改文件、不提交、不推送、不部署。只有用户明确要求实施时，才进入修改流程。

## 4. 开发与验证流程

1. 确认任务目标、边界和当前 `main` 基准；检查目标源码及其调用链。
2. 阅读本文件、`docs/DEVELOPMENT_GUIDELINES.md` 和适用专项规范。
3. 列出修改范围、潜在影响和验证方式。
4. 实施最小且完整的修改，保留现有功能和兼容性。
5. 全部修改完成后统一检查完整差异；运行当前 `package.json` 中适用的 lint、测试、类型检查和 build 命令。不得假定脚本仍与旧文档一致。
6. 检查相关页面、交互、移动端、主题、权限和数据边界；未实际执行的验证必须标注未执行。
7. 交付时用简体中文说明修改文件、测试结果、风险和未完成事项。

不得通过删除测试、放宽安全策略、隐藏错误或降低现有功能质量来获得通过结果。

## 5. 动效与性能硬性要求

**禁止通过减少动态效果来达到性能优化。**

- 不得擅自删除、禁用、缩短或静态化现有动画。
- 不得降低粒子数量、光效强度、透明度表现、颜色变化频率、运动范围或用户已确认的动效参数。
- 不得以性能为由关闭玻璃效果、背景光效或其他已确认视觉效果。
- 必须先通过实际测量定位瓶颈，再从渲染、状态更新、重复计算、DOM、资源加载、缓存、代码拆分和动画实现方式等层面优化。
- 用户主动启用的减少动态效果偏好属于无障碍支持，不得将其作为普通模式下削弱动效的理由。

## 6. OwenFX 产品与数据边界

- 文章与软件详情是独立内容类型；文章正文、软件元数据、用户业务数据和媒体二进制应遵循仓库当前正式架构及专项规范。
- 网站不托管软件安装包；软件信息页使用软件元数据、官方下载入口和外部网盘链接。
- 首页精选推荐保持软件图标卡片，不擅自改成网盘资源列表。
- 保留现有登录、收藏、评论、赞赏、微信公众号入口和移动端导航等已存在功能；修改前核实当前源码及用户最新决定。
- 不因单个页面需求擅自变更共享组件、数据库结构或其他页面的行为。

## 7. Git、GitHub 与 Vercel

- 默认直接更新 `main`；不得擅自创建分支、Pull Request 或预览部署。
- 禁止逐文件提交、分批 Commit 和分批 Push。全部修改完成并统一检查后，一个完整 Commit、一次 Push。
- **统一验证方式：** 代码修改完成并统一审查后，按仓库 Git 规范创建一个完整 Commit、一次推送 `main`；由 `.github/workflows/quality-check.yml` 自动运行 GitHub Actions，执行依赖安装、ESLint、TypeScript、自动化测试和 Next.js Build。该检查在 Push 后运行，不是 Push 前门禁；若失败，先暂停并报告，不擅自追加提交。GitHub Git Data API 的单次完整提交步骤见 `docs/DEVELOPMENT_GUIDELINES.md`。
- 提交说明及面向用户的 Git 操作报告使用简体中文；Git 命令、固定分支名、路径、SHA 和配置键保留原文。
- 不使用强制推送，不重写或覆盖未知远程提交。推送前核对远程 `main`；若出现新提交、冲突或权限阻断，停止并报告。
- GitHub 推送成功后核对远程提交。Vercel 按现有集成自动部署，不重复触发部署。
- 若 Vercel Hobby 部署额度不足或出现额度限制，立即暂停，不重复试错，不擅自产生费用或建议升级。
- 分别报告提交、推送、GitHub 检查、Vercel 构建、生产部署和网站运行验证；不得把这些状态混为一谈。

## 8. 报告真实性

- 所有面向用户和协作者的说明默认使用简体中文。
- 只报告工具结果或实际检查证据支持的状态。
- 明确区分通过、失败、进行中、未执行、未检查和无法验证。
- 生产部署成功不等于网站所有页面和业务功能已正常运行；只有实际验证过的范围才能报告为已验证。
- 不得把计划、建议或尚未执行的操作描述为已完成。

## 9. 指定版本回退：main 历史回溯

用户要求将网站源码恢复到指定 Commit / Tag / 版本时，默认使用 **「main 历史回溯」**，具体流程以 `docs/DEVELOPMENT_GUIDELINES.md` 第 9 节为准。

- 以目标版本的完整 Git Tree 为唯一源码基准，恢复全部文件、目录、新增、删除、重命名及文件内容。
- 基于当前远程 `main` 创建一个新的回退 Commit，并将该 Commit 的父提交设为当前 `main` HEAD；随后仅使用普通 fast-forward 更新 `main`。
- 不使用 `git reset`、`git rebase`、强制推送或重写远程历史；不以逐文件反向修改代替完整 Tree 恢复。
- 回退后的源码文件状态应与目标版本完全一致，但新 Commit 和历史链不同；目标版本之后的旧 Commit 仍保留在 Git 历史中。
- 执行前检查数据库、迁移、R2、外部服务和环境变量兼容性；Git Tree 回退不会恢复或删除这些外部数据。
- 若无法安全普通更新 `main`，立即停止并报告，不得绕过保护规则。

## 10. Vercel 工具使用

涉及 Speed Insights 或 Vercel Toolbar 时，必须先阅读 \x60.agents/skills/owenfx-vercel-tooling/SKILL.md\x60，遵守真实用户性能分析、视觉/交互/无障碍验收要求。

**源码质量验证统一使用 GitHub Actions，不使用 Vercel Sandbox。** 代码修改完成后按 Git 规范统一检查、创建一个 Commit 并一次推送 \x60main\x60；由 \x60.github/workflows/quality-check.yml\x60 自动执行 \x60npm ci\x60、\x60npm run lint\x60、\x60npm run typecheck\x60、\x60npm test\x60 和 \x60npm run build\x60。Actions 在 Push 后运行；若失败，暂停并报告，不擅自追加提交。Vercel 仅负责既有 Git 集成下的构建与生产部署，以及 Speed Insights / Toolbar 对应的性能和体验检查。
