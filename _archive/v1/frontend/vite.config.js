var _a;
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
// 后端地址：开发环境通过代理转发 /api，避免跨域；生产环境可用 VITE_API_BASE_URL 覆盖。
var API_TARGET = (_a = process.env.VITE_API_TARGET) !== null && _a !== void 0 ? _a : 'http://localhost:3000';
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
    server: {
        port: 5173,
        host: true,
        proxy: {
            '/api': {
                target: API_TARGET,
                changeOrigin: true,
            },
            '/uploads': {
                target: API_TARGET,
                changeOrigin: true,
            },
        },
    },
});
