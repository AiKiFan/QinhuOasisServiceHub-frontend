# 全局轻户外 UI 第 1 阶段实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking. 本阶段由当前会话内联执行，不使用子代理，不执行 git commit。

**Goal:** 建立现代山野自然向导风格的跨端设计基础，统一基础组件、通用导航栏和底部 TabBar，不重排业务页面。

**Architecture:** 保留 uni-app + Vue 3 + SCSS。以 `uni.scss` 为唯一 token 来源；原生导航继续服务普通页面，自定义 `AppNavBar` 服务主要 Tab 页面；基础组件只封装视觉和通用交互，不持有业务状态。

**Tech Stack:** uni-app 3、Vue 3、SCSS、H5、微信小程序；不新增依赖、不引入 DOM 库、不下载字体。

---

### Task 1: 设计 token 与全局导航色彩

**Files:**
- Modify: `src/uni.scss`
- Modify: `src/App.vue`
- Modify: `src/pages.json`

- [x] 将现有 `$color-*` 别名映射到轻户外色板，保留旧变量名以避免改动业务页面。
- [x] 新增字体、4px 间距网格、16px 卡片圆角、阴影、动效时长和 TabBar 空间 token。
- [x] 展示字体仅使用系统字体栈：`Avenir Next / Futura / Century Gothic / PingFang SC / Microsoft YaHei / sans-serif`，不引入远程字体和小程序字体包。
- [x] 全局页面改为 `#F6F8F6`、深绿灰正文和 1.5 行高；H5 减少动态效果媒体查询只在 H5 条件编译中生效。
- [x] `pages.json` 只修改导航与背景样式值，不增删或修改任何路由。

验证：H5 构建成功；`git diff -- src/pages.json` 不含 `path` 变化。

### Task 2: 跨端基础组件

**Files:**
- Create: `src/components/AppNavBar/index.vue`
- Create: `src/components/AppButton/index.vue`
- Create: `src/components/AppCard/index.vue`
- Create: `src/components/AppTag/index.vue`

- [x] `AppNavBar` 接收 `title`、`showBack`，通过 `uni.getSystemInfoSync()` 处理状态栏；返回只调用 `uni.navigateBack()`。
- [x] 导航标题左对齐并截断，微信小程序为右上角胶囊预留空间；H5 使用毛玻璃，MP/App 使用半透明渐变背景。
- [x] `AppButton` 提供 `primary/accent/secondary/ghost`、加载、禁用、块级和胶囊样式；禁用或加载时不发出 `tap`。
- [x] `AppCard` 提供统一白卡、16px 圆角和柔和阴影；`AppTag` 提供绿色及玻璃态胶囊。
- [x] 不使用 `window`、`document`、浏览器事件或 DOM 操作。

验证：首页接入 `AppButton/AppCard/AppTag`，四个主要 Tab 页接入 `AppNavBar` 后，H5 与 MP 编译均包含这些组件且无错误。

### Task 3: TabBar 统一样式与安全区

**Files:**
- Modify: `src/components/TabBar/index.vue`
- Modify: `src/pages/index/index.vue`
- Modify: 含 TabBar 的现有页面底部留白样式

- [x] 所有现有 TabBar 使用绿色 SVG、浅绿胶囊选中态、柔和阴影，不再只限首页 `variant="outdoor"`。
- [x] 保留 `active`、`lang` 和现有 `uni.reLaunch` 跳转方式，不改目标路由。
- [x] H5 条件编译启用 `backdrop-filter`；MP/App 使用 `rgba + linear-gradient` 降级。
- [x] 使用 `constant(safe-area-inset-bottom)` 和 `env(safe-area-inset-bottom)`；页面底部留白同步增加安全区。
- [x] 按压反馈限制在 150–250ms，无装饰性循环动画。

验证：首页、搜索、收藏、个人中心截图中选中态正确，底部内容不被遮挡；MP 编译 WXSS 包含安全区规则且不包含 H5 条件编译块。

### Task 4: 主要 Tab 页通用导航与首页展示字体

**Files:**
- Modify: `src/pages/search/index.vue`
- Modify: `src/pages/favorites/index.vue`
- Modify: `src/pages/rank/index.vue`
- Modify: `src/pages/profile/index.vue`
- Modify: `src/pages/index/index.vue`
- Modify: `src/components/HomeHero/index.vue`
- Modify: `src/components/WeatherCard/index.vue`
- Modify: `src/pages.json`

- [x] 搜索、收藏、排行、个人中心使用 `AppNavBar`，标题继续读取现有 `page.*.title` i18n key。
- [x] 仅将这四个页面改为 `navigationStyle: custom`；首页保持现有自定义 Hero，其他页面继续使用原生导航。
- [x] 首页 Hero 品牌与标题使用 `$outdoor-font-display`，正文仍使用 `$outdoor-font`；不使用宋体、明朝体、书法体、纸色、刊号或粗分割线。
- [x] Hero 的状态标签和 CTA、天气卡外壳接入基础组件，保留真实接口、开放状态计算及所有点击行为。

验证：四个页面标题、返回行为、语言切换及首页 CTA 与天气数据保持原行为。

### Task 5: 分端验收并停止

**Files:**
- Create outside repository: H5 验收截图与浏览器 DOM 输出

- [x] 执行 `npm run build:h5`，要求退出码 0 和 `DONE Build complete`。
- [x] 执行 `npm run build:mp-weixin`，要求退出码 0 和微信小程序构建成功信息。
- [x] 在 3002 端口以真实测试 API 启动 H5 预览，分别截取首页、搜索、收藏和个人中心；检查导航、TabBar、安全区留白及字体层级。
- [x] 检查 `dist/build/mp-weixin` 中导航组件和 WXSS 降级规则；未使用微信开发者工具时明确标注“仅编译验收，未做真机视觉验收”。
- [x] 汇总改动文件、构建结果、截图路径和未覆盖事项，停止在第 1 阶段；不提交、不部署、不进入第 2 阶段。
