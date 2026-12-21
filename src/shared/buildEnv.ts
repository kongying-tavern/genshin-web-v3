/** 构建与运行环境标志。 */
export const isToyBuild = process.env.TOY_BUILD === 'true'
export const isDev = import.meta.env.DEV
export const apiBase = process.env.VITE_API_BASE
