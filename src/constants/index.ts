export * from "./permissions";

/** 邮件、WhatsApp 和独立 AI 审查文档的单文件上限。 */
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

/** 应用存储前缀 */
export const APP_PREFIX = "vea";

/**
 * 超级管理员角色标识
 *
 * @description
 * 拥有系统最高权限，可以访问所有资源
 */
export const ROLE_ROOT = "ROOT";
export const ROLE_BOSS = "BOSS";

/**
 * 存储键名常量
 *
 * @description
 * 统一管理所有 localStorage/sessionStorage 的键名
 * 命名规则：{APP_PREFIX}:{分类}:{具体名称}
 */
export const STORAGE_KEYS = {
  // 认证
  ACCESS_TOKEN: `${APP_PREFIX}:auth:access_token`,
  REFRESH_TOKEN: `${APP_PREFIX}:auth:refresh_token`,
  REMEMBER_ME: `${APP_PREFIX}:auth:remember_me`,
  LOGIN_SESSION: `${APP_PREFIX}:auth:login_session`,
  SESSION_STATE: `${APP_PREFIX}:auth:session_state`,

  // 系统
  DICT_CACHE: `${APP_PREFIX}:system:dict_cache`,

  // UI
  LOGIN_SCOPE: `${APP_PREFIX}:ui:login_scope`,
  SHOW_TAGS_VIEW: `${APP_PREFIX}:ui:show_tags_view`,
  TAGS_VIEW_STYLE: `${APP_PREFIX}:ui:tags_view_style`,
  SHOW_APP_LOGO: `${APP_PREFIX}:ui:show_app_logo`,
  SHOW_WATERMARK: `${APP_PREFIX}:ui:show_watermark`,
  PAGE_SWITCHING_ANIMATION: `${APP_PREFIX}:ui:page_switching_animation`,
  LAYOUT: `${APP_PREFIX}:ui:layout`,
  SIDEBAR_COLOR_SCHEME: `${APP_PREFIX}:ui:sidebar_color_scheme`,
  THEME: `${APP_PREFIX}:ui:theme`,
  THEME_COLORS: `${APP_PREFIX}:ui:theme_colors`,
  UI_DENSITY: `${APP_PREFIX}:ui:density`,
  DASHBOARD_MAP_VIEW: `${APP_PREFIX}:ui:dashboard_map_view`,

  // 应用
  DEVICE: `${APP_PREFIX}:app:device`,
  LANGUAGE: `${APP_PREFIX}:app:language`,
  SIDEBAR_STATUS: `${APP_PREFIX}:app:sidebar_status`,
  ACTIVE_TOP_MENU_PATH: `${APP_PREFIX}:app:active_top_menu_path`,
} as const;

/** 存储键名类型 */
export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
