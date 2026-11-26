/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API 基础路径，默认走 Vite 代理 /api */
  readonly VITE_API_BASE_URL?: string;
  /** 开发代理目标后端地址 */
  readonly VITE_API_TARGET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
