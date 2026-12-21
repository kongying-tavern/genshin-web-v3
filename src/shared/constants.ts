/**
 * 跨模块复用的固定值：静态资源地址、站点接口与开发凭证。
 * 值是既有对接契约，保持不变；此处只集中声明，消除散落的字面量。
 */

// 静态资源
export const defaultIconUrl = 'https://assets.yuanshen.site/icons/-1.png'
export const noImageUrl = 'https://assets.yuanshen.site/images/noImage.png'
export const tileUrlPrefix = 'https://assets.yuanshen.site/tiles_'
export const webConfigUrl = 'https://assets.yuanshen.site/webapp.json'
export const webConfigPreviewUrl = 'https://assets.yuanshen.site/webapp-preview.json'

// 站点
export const siteUrl = 'https://yuanshen.site'
export const loginRedirectUrl = `${siteUrl}/login.html`

// Gitee OAuth 与存档接口
export const giteeAuthorizeUrl = 'https://gitee.com/oauth/authorize'
export const giteeTokenUrl = 'https://gitee.com/oauth/token'
export const giteeGistApiUrl = 'https://gitee.com/api/v5/gists'

// 开发环境凭证（与 clientList 的生产凭证区分）
export const devClientId = '277ea02bae5fce96d432b7609ba03266482c00ef2d99639c71f5d3389ff01228'
export const devClientSecret = 'bf49d65a1a9e66878a29ff71756d599243206959d24cc1dc623de3d8dfcfb049'
export const devRedirectUrl = 'http://localhost:9000/'
