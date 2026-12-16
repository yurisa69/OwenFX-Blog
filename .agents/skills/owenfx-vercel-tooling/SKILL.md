---
name: owenfx-vercel-tooling
description: OwenFX 使用 Speed Insights 与 Vercel Toolbar 进行真实用户性能分析、布局/交互/无障碍检查的规范。源码质量验证统一由 GitHub Actions 执行。
---

# OwenFX Vercel 性能与体验工具规范

## 1. 工具职责与选择时机

| 工具 | 何时使用 | 主要用途 |
| --- | --- | --- |
| GitHub Actions | 源码修改完成并推送到 \x60main\x60 后 | 自动执行依赖安装、ESLint、TypeScript、自动化测试和 Next.js Build；工作流见 \x60.github/workflows/quality-check.yml\x60 |
| Speed Insights | 需要评估真实访客的页面加载、交互响应和视觉稳定性，或比较部署前后的性能变化 | 查看真实用户 Core Web Vitals，并按设备、环境、路由/路径和时间范围分析 |
| Vercel Toolbar | 需要定位页面布局偏移、交互耗时或可访问性问题，尤其是视觉/响应式改动验收 | 检查 Layout Shifts、Interaction Timing 和 Accessibility Audit |

**源码修改与质量检查不使用 Vercel Sandbox。** GitHub Actions 是 Push 后自动检查，不是 Push 前门禁。纯文档修改可按风险进行格式、链接、路径、编码和差异检查；不得把尚未运行的 Actions 描述为通过。

## 2. GitHub Actions：源码质量验证

### 2.1 触发方式

当前 \x60.github/workflows/quality-check.yml\x60 配置以下触发器：

- Push 到 \x60main\x60：正式源码推送后自动检查。
- Pull Request 到 \x60main\x60：存在合并请求时自动检查；是否创建 PR 仍由用户决定，不得擅自创建。
- \x60workflow_dispatch\x60：工作流支持手动触发，但只有在用户明确要求且工具支持时才使用；不得为了常规验证额外重复运行。

### 2.2 检查内容

工作流当前执行：

1. 使用仓库 \x60.nvmrc\x60 指定的 Node.js 版本。
2. 使用 \x60npm ci\x60 按 lockfile 安装依赖。
3. 使用 \x60npm run lint\x60 执行 ESLint。
4. 使用 \x60npm run typecheck\x60 执行 TypeScript 检查。
5. 使用 \x60npm test\x60 执行自动化测试。
6. 使用 \x60npm run build\x60 构建 Next.js 生产版本。

以工作流和当前 \x60package.json\x60 实际内容为准；脚本发生变化时先检查，不得根据旧文档假定命令仍有效。

### 2.3 运行边界与失败处理

- GitHub Actions 使用 Public 仓库可用的标准 GitHub-hosted Runner；不得为常规质量检查创建 Vercel Sandbox。
- CI 使用工作流内定义的非真实占位环境变量完成构建，不连接生产 Supabase、不访问真实 R2、不写入用户数据，也不执行生产迁移。
- Push 后立即检查对应 Commit 的 workflow run；状态为 queued / in_progress 时如实报告进行中，只有全部必需步骤成功才报告通过。
- 若检查失败，读取具体失败步骤和日志，暂停并报告。未经用户再次授权，不追加修复 Commit、不再次 Push、不手动重跑工作流。
- GitHub Actions 通过只代表工作流所覆盖的自动化检查通过，不代表 Vercel 部署成功或网站运行正常；这些状态必须分别核对。

## 3. Speed Insights：真实用户性能分析

### 3.1 使用时机

- 首页、软件详情页、文章详情页有加载、交互延迟或布局稳定性优化时。
- 完成影响首屏、图片/字体、路由渲染、客户端脚本、卡片或动画实现的修改后，需要比较真实用户体验。
- 用户要求检查移动端/桌面端真实访问性能，或对比不同部署版本的性能变化时。

### 3.2 检查范围

1. 在 Vercel 项目的 Speed Insights 中选择正确时间范围和 Production 环境；需要分析候选版本时，只有现有且已获准的环境才可使用，不得擅自创建 Preview Deployment。
2. 按 Mobile / Desktop 设备维度检查数据。
3. 分别筛选首页、软件详情、文章详情对应的 Route / Path；确认实际路由后再筛选，不得猜测路径。
4. 重点检查 LCP、INP、CLS、FCP 和可用的其他 Web Vitals；同时记录样本量、时间范围、环境和部署版本。
5. 对比修改前后时，尽量使用相近时间窗口、设备和路由；流量不足或样本量过小时标记为数据不足，不推断性能提升。

### 3.3 数据解释与边界

- Speed Insights 反映真实访客设备产生的遥测数据，不是指定型号手机的自动化实验室测试，也不保证每个页面、每种设备都有足够样本。
- 若数据缺失、流量不足或路由无法区分，标记「暂无足够真实用户数据」，再考虑经批准的浏览器实验室测试或真实设备人工检查。
- 不编造毫秒数、分数、FPS、样本量或优化百分比。
- Speed Insights 只用于性能观测；不要将其误认为 Web Analytics，也不要借此收集不必要的个人数据。
- 若项目尚未启用，先检查当前项目设置、依赖和计费/用量影响。安装 \x60@vercel/speed-insights\x60、修改应用入口或启用项目功能属于实际配置变更，须先列出影响并取得用户明确授权；不得在仅要求审查时擅自启用。

## 4. Vercel Toolbar：布局、交互与无障碍验收

### 4.1 使用时机

- 玻璃模糊、渐变、阴影、光效、卡片尺寸或内容加载方式发生变化后。
- 移动端布局、响应式断点、导航、弹层、图片和字体加载可能造成布局跳动时。
- 需要检查交互响应时间、键盘可用性或无障碍问题时。

### 4.2 检查项目

1. **Layout Shifts：** 定位触发布局偏移的具体元素，检查字体加载、图片/视频尺寸、异步内容、卡片高度、标签换行和动画是否改变布局。
2. **Interaction Timing：** 检查关键点击、导航、搜索、筛选、弹层和主题切换的交互耗时及 INP；结合实际交互路径判断问题来源。
3. **Accessibility Audit：** 运行 Toolbar 提供的无障碍审查，处理可复现的问题；重点检查语义结构、标签、焦点、键盘操作、颜色对比和交互名称。
4. 重点覆盖首页精选软件卡片、软件详情页、文章详情页、移动端底部导航和玻璃效果区域。
5. 检查时记录页面路径、部署/Commit、视口尺寸、设备类型、主题、操作步骤和问题元素，避免只有截图而没有复现条件。

### 4.3 使用限制

- Toolbar 的 Layout Shift、Interaction Timing 和 Accessibility Audit 是定位工具，不等于完整 WCAG 合规认证，也不能替代真实设备和辅助技术测试。
- Toolbar 在 Preview 部署默认可用，但 OwenFX 默认不创建 Preview Deployment；优先使用用户已授权且现存的部署或本地环境。
- 若需在 Production 或 Local 环境启用 Toolbar，先检查当前项目配置和官方接入方式。安装依赖、修改入口、改变项目/团队可见性设置前，必须先列出变更并取得明确授权。
- 不为使用 Toolbar 擅自公开内部调试信息、发布评论或创建额外部署；用户未要求时不向 Toolbar 评论线程发布内容。
- 若 Toolbar 不可用，明确标记未检查，不得把浏览器目测描述成 Toolbar 检查结果。

## 5. 统一验收报告

每次使用上述工具后，按实际使用情况报告：

1. GitHub Actions 对应 Commit、运行状态、各检查步骤及失败摘要（如有）。
2. Speed Insights 的环境、时间范围、设备、路由、样本量和指标；无数据时说明。
3. Toolbar 检查页面、视口、Layout Shifts、Interaction Timing 和 Accessibility Audit 结果。
4. GitHub Commit / Push、Vercel 构建、生产部署和网站运行验证状态。

每项均标记通过、失败、进行中、未执行、数据不足或无法验证。禁止把工作流已触发、检查已执行和检查通过混为一谈。

## 6. 官方资料

- GitHub Actions: https://docs.github.com/actions
- Speed Insights: https://vercel.com/docs/speed-insights
- Speed Insights Quickstart: https://vercel.com/docs/speed-insights/quickstart
- Speed Insights Metrics: https://vercel.com/docs/speed-insights/metrics
- Vercel Toolbar: https://vercel.com/docs/vercel-toolbar
- Layout Shift Tool: https://vercel.com/docs/vercel-toolbar/layout-shift-tool
