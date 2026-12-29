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

## 管理端视觉与交互规范

新增或改版页面、组件时，先对照同类实现。普通列表和左侧分类树参考[用户管理](src/views/system/user/index.vue)，列表联动详情参考[组团社](src/views/resources/agency/components/AgencyTable.vue)，分组表单参考[酒店](src/views/resources/hotel/index.vue)。工作台、收件箱等专用页面保留各自的布局和操作流程。

### 导航与页面层级
- 新组件沿用[主题变量](src/styles/theme.scss)和公共组件的文字层级、间距、圆角、边框与阴影。通用外观在共享组件或全局样式中维护，避免每个页面单独覆盖。
- 侧栏按组展示菜单，突出当前选中项。顶栏和登录页的主题、语言按钮各自独立，沿用 `toolbar-icon` 的固定尺寸、悬停手形和键盘焦点样式。
- 消息角标绝对定位，不能撑开按钮。WhatsApp 只有一个角标时放在右上角；未读消息数（红）与待分配会话数（橙）同时出现时，合并为顶部居中的双色分段胶囊（左红右橙）。各自超过 99 显示 `99+`，悬停时说明数量与颜色含义。
- 普通页面用 `PageShell` 根据路由生成面包屑和标题，新增等页面级操作放 `#actions`，左侧分类树放 `#aside`。同一标题只显示一次，标题和菜单名旁不加记录数角标。列表总数放在分页区。
- 普通说明就近使用次要文字，按内容宽度显示，长文自然换行，不铺满整行底色。警告、错误和操作结果保留清晰的状态反馈。

### 筛选、表格与详情
- 普通列表在 `PageShell` 内依次放 `FilterBar` 和 `SectionCard fill`。刷新等列表工具用 `TableToolbar`，放在筛选栏的 `#actions`。卡片内使用带稳定 `row-key` 的 `DataTable fill` 和 `Pagination`。
- 每个筛选字段用带可见 `:label` 的 `el-form-item`，占位文案只提示接口支持的条件。关键词用 `$t('common.keywords')` 和 `filter-bar__wide`，窄侧栏单行搜索用 `FilterBar variant="compact"`。
- 列表和弹窗内的筛选统一自动查询，不设置「搜索」按钮或可点击的搜索图标。文本输入采用 300 毫秒防抖，同一列表的多个输入框共用一个计时器。按回车立即查询，输入法选词时除外。下拉选项或日期变化时立即查询。筛选条件变化后回到第一页，立即查询前取消待执行的防抖请求，避免重复查询。优先复用 `useDebouncedSearch` 和 `runOnEnter`。
- 每个列表和页签都要突出能识别记录的字段，如名称、团号或航班号。编号、英文名等作为辅助信息时用次要文字。金额右对齐，区分缺价与实际零价。餐厅和景点缺价显示「待补价」，零价显示 `0.00`。
- 按内容分配列宽，给常用操作留足空间。行操作复用 `RowActions`，按权限显示。公共资源维护优先复用 `ResourceTable` 和 `ResourceEditorDialog`。
- 需要联动详情时，点击名称或行即可选中并高亮该行。宽屏在右侧显示详情，窄屏打开抽屉。行内操作和展开按钮不切换详情。筛选、刷新或翻页后，详情须与当前有效选中项一致。

### 弹窗、抽屉与表单
- 表单弹窗用 `AppDialog`，抽屉用 `AppDrawer`。沿用组件的尺寸档位、标题区、正文滚动和底部操作区。确认框使用统一蒙版，等待用户确认时不叠加页面或表格加载遮罩。
- 长表单用 `FormSection` 按业务分组，统一标签、控件尺寸、字段间距和行内校验反馈。远程选项复用 `RemoteSelect` 或 `ResourceSelect`，不为下拉加载全库。
- 表单必填须在 `el-form-item` `prop` 与 rules 中声明并阻止空提交（不只画星号）；数值字段清空保留 `null` 不转 `0`，最小值与精度与后端 DTO 一致；新增表单未要求默认值的地区字段从空值开始，不继承旧值或浏览器地址，编辑时按当前记录回填；自由文本与资源选择按需求区分，不擅自限制为下拉。

### 删除与取消
- 只允许单条删除，不新增批量删除入口、专用勾选列或批量删除接口调用。删除按钮用 `type="danger"`，下拉删除项用 `is-danger`。确认按钮文案为「删除」时也用红色。
- 确认文案写明对象类型和名称，必要时补充编号、账号等可识别信息，保留删除后果说明。可复用 [formatDeleteLabel](src/utils/delete-confirmation.ts)。确认后只对该对象发起一次删除请求。
- 用户取消操作时静默返回。通过取消按钮、关闭按钮、Esc 或点击蒙版退出确认框，均不得提交或弹出取消提示。保留未保存提醒和实际失败反馈。

### 界面验收
- 新页面和新组件交付前，在浏览器中对照同类页面，检查宽窄屏、中英文、深浅色和紧凑模式下的层级、换行、截断与滚动。按涉及的功能检查加载中、空数据、筛选无结果、失败重试、只读权限和操作反馈。删除流程使用模拟数据或隔离环境验证。

## 文案与 i18n
- 所有新增/修改静态 UI 文案一律使用 vue-i18n（`$t` / `useI18n`），同步维护 `zh-cn.json` 与 `en.json`（禁止先硬编码后补翻译）；优先复用 `common.*` 与已有键；英文以中文为准、简短自然，保留数值、单位、插值及操作后果。上下文明确时按钮只写动作。
- 文案与选项标签须随 locale 切换响应式更新（不在模块加载时固定译文）；不翻译管理员录入内容、服务端业务数据或指定语言的打印内容。
- 同一对象/字段/状态/动作在菜单、表单、日志与导出中统一用词，不同概念分开命名（如「组团社」≠「成团记录」）；合并重复词条时同步清理双语无调用旧键。
- 空值占位统一使用半角短横线 `-`，禁止使用长横线 `—` 作为空值占位符。

## 编码、状态、API 与验证
- 前端格式用 ESLint，不用 Prettier。常量和枚举成员用 UPPER_SNAKE_CASE，函数用动词开头的 camelCase，类型用 PascalCase。
- 命名：布尔值用 `is/has/can/should` 前缀；单一可复用动作不用 `handle` 前缀，事件流程编排入口用 `handle*`；TS/JS 模块 kebab-case，Vue 组件 PascalCase，页面 `index.vue`，Composables `use*`（参数用 options 对象，对外只读状态用 `readonly()`），Store `use*Store`（Setup Store，组件外用 `useXxxStoreHook()`）。
- `<script setup>` 内部顺序：导入（Vue → 第三方 → 类型 → 内部 → 相对路径）→ Props/Emits → 状态 → 计算属性 → 监听器 → 生命周期 → 方法 → `defineExpose`。注释只写背景、边界与原因，不复述代码或写横线分隔标题。需要函数 JSDoc 时至少写三行，摘要以句号结束，@param 与 @returns 分行写。组件超过 300 行时按职责评估，只做局部修改时不按行数拆分。日期和金额计算复用现有工具。
- 状态归属：Pinia 仅管身份、权限菜单、字典与全局界面；单页复杂未保存编辑（如行程）由页面 composable 持有，不为单页编辑新增全局 store；根 `types/*.d.ts` 是插件自动声明，不替代 `src/types`。
- 请求通过 `src/services/*.service.ts` 调用 `src/api/request.ts`（`/api` 无 `/v1`，解包 `data`，204 返回 undefined；token 经 auth-storage 存取，401 合并刷新后只重试一次）；分页使用 PageResult，非分页按合同处理。类型变化核对表单、列表、详情、保存及冻结/PDF 消费者。错误优先展示后端非空 `message`，缺失时按错误码或 HTTP 状态展示本地化提示，失败不吞成成功空数据；隐藏 UI 不能替代后端数据范围校验。
- 验证：优先调整已有相关测试，按风险写/跑测试（重点覆盖金额、人数/房间、筛选保存、防重提交），不为静态展示或简单透传机械新增测试；命令：`pnpm exec eslint <文件>`、`pnpm test <测试文件>`。全项目类型检查由本地提交钩子在暂存区 lint 完成后运行一次。开 PR 前在项目根目录运行 `python3 scripts/local-ci.py web --publish`。PR 和 main 只核对本机签名与合并文件树，环境构建只打包和验证上线结果。改导航或 503 恢复时验证旧客户端配新菜单，保留未保存表单。
