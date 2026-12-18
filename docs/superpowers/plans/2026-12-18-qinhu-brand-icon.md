# 沁湖品牌图标替换 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 将用户选定的 F「沁湖航线」同时用于浏览器 favicon 和登录页品牌图标。

**Architecture:** 在 `src/static` 中只保存一份本地 SVG，HTML favicon 与 uni-app 登录页都引用同一路径。图形完全由 SVG path 和 gradient 构成，不依赖字体、远程图片或浏览器 DOM API。

**Tech Stack:** uni-app 3、Vue 3、Vite 5、SVG、SCSS。

---

### Task 1: 建立品牌图标资源与引用检查

**Files:**
- Create: `src/static/icons/brand/qinhu-mark.svg`
- Test: `C:\Users\AiKiFan\qinhu-brand-icon-check.mjs`

- [x] **Step 1: 编写并运行失败的资源检查**

用 Node 检查 SVG 文件、`index.html` 的 favicon 引用和登录页的 `<image>` 引用；实施前应因文件和引用不存在而失败。

- [x] **Step 2: 创建单一 SVG 资源**

创建 128×128 viewBox 的 F 方案：晴空蓝到湖蓝渐变圆角底、白色 Q、荧光水波与黄绿色路线尾部。所有渐变 ID 仅在文件内部使用。

- [x] **Step 3: 检查 SVG 基本结构**

确认文件包含 `viewBox="0 0 128 128"`，不包含 `<text>`、`@font-face`、远程 URL 或栅格图片。

### Task 2: 接入 favicon 与登录页

**Files:**
- Modify: `index.html`
- Modify: `src/pages/login/index.vue`
- Modify: `.gitignore`

- [x] **Step 1: 添加 favicon**

在 `<head>` 中加入：

```html
<link rel="icon" type="image/svg+xml" href="/static/icons/brand/qinhu-mark.svg" />
```

- [x] **Step 2: 替换登录页 emoji**

将品牌区的 `🏯` 文本替换为：

```vue
<image
  class="login-brand__logo"
  src="/static/icons/brand/qinhu-mark.svg"
  mode="aspectFit"
  :aria-label="t('page.login.title')"
/>
```

将 `.login-brand__logo` 设置为 `112rpx × 112rpx`、`margin-bottom: 24rpx`，保留原品牌标题和副标题。

- [x] **Step 3: 排除视觉预览工作目录**

在 `.gitignore` 添加 `.superpowers/`，避免方案预览 HTML 和浏览器事件进入版本控制。

### Task 3: 验证

**Files:**
- Test: `dist/build/h5/index.html`
- Test: `dist/build/mp-weixin/pages/login/index.wxml`
- Test: `dist/build/mp-weixin/static/icons/brand/qinhu-mark.svg`

- [x] **Step 1: 运行资源检查**

确认 SVG、favicon 和登录页引用全部存在。

- [x] **Step 2: 构建双端**

运行 `npm run build:h5` 与 `npm run build:mp-weixin`，两者均应出现 `DONE Build complete`。

- [x] **Step 3: 检查构建产物**

确认 H5 favicon 地址、SVG 静态资源、小程序登录页 `<image>` 均存在，且没有远程字体依赖。

- [x] **Step 4: 报告而不提交**

列出改动文件和验证结果。未经用户再次授权，不执行 `git commit` 或 `git push`。
