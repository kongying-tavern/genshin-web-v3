/**
 * 本地存储与 Cookie 的键名。
 * 值是既有存储契约，保持不变；此处只集中声明，消除散落的字面量。
 */

// 游客凭证
export const userTokenKey = '_yuanshen_map_usertoken'
export const tokenExpireKey = '_yuanshen_map_expire'

// Gitee 登录
export const giteeUserCodeKey = '_gitee_usercode'
export const giteeAccessTokenKey = '_gitee_access_token'
export const giteeRefreshTokenKey = '_gitee_refresh_token'
export const giteeAccessExpiresKey = '_gitee_access_expires'
export const giteeClientIdKey = '_yuanshenmap_client_id'
export const giteeReturnPathKey = '_gitee_return_path'
export const giteeReturnOriginKey = '_gitee_return_origin'
export const giteeCurrentClientKey = 'currentClient'
export const giteeCookieDomainKey = '_gitee_cookie_domain'
export const giteeSharedAuthKey = '_gitee_shared_auth'
export const giteeLoginSessionKey = '_gitee_login_session'

// 存档
export const saveIdKey = '_yuanshenmap_saveid'
export const saveTimeKey = '_yuanshenmap_save_time'
export const saveBaseKey = '_yuanshenmap_save_base'

// 地图标记
export const markedLayersKey = 'marked_layers'
export const markedTimeLayersKey = 'marked_timelayers'
export const markedCountKey = 'marked_count'
