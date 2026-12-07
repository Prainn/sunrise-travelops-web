# Sunrise TravelOps Web

遵守[根导航](../AGENTS.md)。本文件仅保留 ESLint（`eslint.config.ts`）与静态规范测试（`src/__tests__/code-conventions.spec.ts`）无法自动捕捉的前端约定。

## Modern Web Guidance 与浏览器基线
- 涉及浏览器原生 UI/CSS/客户端 JS（弹窗/浮层、表单校验与自动填充、可访问性、表格与滚动、深色模式、动画、LCP/INP/CLS/图片性能、HTML 清洗、日期时区）改动前，先通过 `pnpx modern-web-guidance@latest search "<2–5英文词>"` 与 `retrieve "<id>"` 查询现行做法（仅在用户明确要求现代化扫描时运行 `legacy-scan`；纯文案/i18n、业务规则、service/type、测试和工具配置不触发；外网失败时按项目规范实现并说明；披露按本项目约定，实际采用时在交付说明末附 `### Modern Web Guidance` 小节）。
- **组件优先**：项目共享组件和 Element Plus 优先于原生替换（如弹窗仍用 `AppDialog`，不改原生 `<dialog>`）；不擅自引入新依赖或 polyfill。
- **浏览器支持**：仅支持最近 3 年主流浏览器（`Baseline <当前年份-3>`，2026 年即 Baseline 2023）。不晚于基线的特性直接使用、不写回退或 polyfill；更新特性仅在确有需要时做特性检测并简单降级，不引入 polyfill。

## 样式（UnoCSS 优先）
- 保持现有断点、主题与选择器优先级。**优先使用 UnoCSS** utility class 编写布局、间距、尺寸、字体与颜色；精确尺寸或 CSS 变量用 arbitrary value，不为了默认刻度改变设计尺寸；复用组合可写入 `uno.config.ts` shortcuts 或 `@apply`。
- 普通静态样式不新增内联 `style`；条件样式用包含完整 utility class 的 `:class`，**禁止动态拼接 UnoCSS 类名**。
- 仅在无法等价转换时保留 SCSS（Element Plus 内部覆盖、`:deep()`、复杂组合选择器、关键帧动画、Sass 计算、PDF 导出排版、运行时计算 `:style`）。不靠批量 `!important` 解决层叠；优先用组件属性/插槽，避免滥用 `:deep()`。
- 颜色优先使用 UI 库/项目 CSS 变量；页面高度优先 min-height，避免固定 height: 100vh。z-index 用 CSS 变量分层不写魔法数字；状态类用 `is-*`，语义/变体类用 kebab-case BEM（`block__element--modifier`）。

## 页面布局、组件与表单
- 新页面先核对一个同类页面的组件、加载、空态和失败反馈。筛选提示只写接口支持的条件。
- 普通“筛选 + 表格 + 分页”列表页骨架：`PageShell`（左侧分类/树用 `#aside`）→ `FilterBar`（每字段用 `el-form-item` 包裹，须有可见 `:label`，placeholder 不能替代 label；关键词复用 `$t('common.keywords')` 加 `filter-bar__wide`，额外按钮放 `#actions`；窄侧栏单行搜索用 `FilterBar variant="compact"`）→ `SectionCard fill` → `TableToolbar` + `DataTable fill`（稳定 `row-key`）+ `Pagination`。
- 符合公共资源维护语义的页面复用 `ResourceTable` / `ResourceEditorDialog`；弹窗用 `AppDialog`；远程选项复用 `RemoteSelect` / `ResourceSelect`（不为下拉加载全库）；中英文及窄屏下须检查换行与提示截断。
- 表单必填须在 `el-form-item` `prop` 与 rules 中声明并阻止空提交（不只画星号）；数值字段清空保留 `null` 不转 `0`，最小值与精度与后端 DTO 一致；新增表单未要求默认值的地区字段从空值开始，不继承旧值或浏览器地址，编辑时按当前记录回填；自由文本与资源选择按需求区分，不擅自限制为下拉。

## 文案与 i18n
- 所有新增/修改静态 UI 文案一律使用 vue-i18n（`$t` / `useI18n`），同步维护 `zh-cn.json` 与 `en.json`（禁止先硬编码后补翻译）；优先复用 `common.*` 与已有键；英文以中文为准、简短自然，保留数值、单位、插值及操作后果。上下文明确时按钮只写动作。
- 文案与选项标签须随 locale 切换响应式更新（不在模块加载时固定译文）；不翻译管理员录入内容、服务端业务数据或指定语言的打印内容。
- 同一对象/字段/状态/动作在菜单、表单、日志与导出中统一用词，不同概念分开命名（如「组团社」≠「成团记录」）；合并重复词条时同步清理双语无调用旧键。

## 编码、状态、API 与验证
- 前端格式用 ESLint，不用 Prettier。常量和枚举成员用 UPPER_SNAKE_CASE，函数用动词开头的 camelCase，类型用 PascalCase。
- 命名：布尔值用 `is/has/can/should` 前缀；单一可复用动作不用 `handle` 前缀，事件流程编排入口用 `handle*`；TS/JS 模块 kebab-case，Vue 组件 PascalCase，页面 `index.vue`，Composables `use*`（参数用 options 对象，对外只读状态用 `readonly()`），Store `use*Store`（Setup Store，组件外用 `useXxxStoreHook()`）。
- `<script setup>` 内部顺序：导入（Vue → 第三方 → 类型 → 内部 → 相对路径）→ Props/Emits → 状态 → 计算属性 → 监听器 → 生命周期 → 方法 → `defineExpose`。注释只写背景、边界与原因，不复述代码或写横线分隔标题。需要函数 JSDoc 时至少写三行，摘要以句号结束，@param 与 @returns 分行写。组件超过 300 行时按职责评估，只做局部修改时不按行数拆分。日期和金额计算复用现有工具。
- 状态归属：Pinia 仅管身份、权限菜单、字典与全局界面；单页复杂未保存编辑（如行程）由页面 composable 持有，不为单页编辑新增全局 store；根 `types/*.d.ts` 是插件自动声明，不替代 `src/types`。
- 请求通过 `src/services/*.service.ts` 调用 `src/api/request.ts`（`/api` 无 `/v1`，解包 `data`，204 返回 undefined；token 经 auth-storage 存取，401 合并刷新后只重试一次）；分页使用 PageResult，非分页按合同处理。类型变化核对表单、列表、详情、保存及冻结/PDF 消费者。错误优先展示后端非空 `message`，缺失时按错误码或 HTTP 状态展示本地化提示，失败不吞成成功空数据；隐藏 UI 不能替代后端数据范围校验。
- 验证：优先调整已有相关测试，按风险写/跑测试（重点覆盖金额、人数/房间、筛选保存、防重提交），不为静态展示或简单透传机械新增测试；命令：`pnpm exec eslint <文件>`、`pnpm type-check`、`pnpm test <测试文件>`（`pnpm build` 含类型检查，`build-only` 不含）；Husky pre-commit 自动检查暂存区 lint 与 `type-check`。改导航或 503 恢复时验证旧客户端配新菜单，保留未保存表单。
