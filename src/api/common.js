//一些常用的普通函数
import { Notify, Cookies } from "quasar";
import { get_gitee_token, refresh_gitee_token } from "../service/user_request";

// 提示框
function create_notify(msg, type = "positive", position = "top") {
  Notify.create({
    type: type,
    message: msg,
    position,
    timeout: 1000,
  });
}
//设置cookies
function set_Cookies(token_name, token, expires, domain) {
  const options = {
    expires: `${expires}s`,
  };
  if (domain) {
    options.domain = domain;
  }
  Cookies.set(token_name, token, options);
}
//设置localstorage
function set_Storage(name, value) {
  localStorage.setItem(name, value);
}
//获取cookies
function get_Cookies(name) {
  return Cookies.get(name);
}
//获取localstorage
function get_Storage(name) {
  return localStorage.getItem(name);
}
//检查gitee相关token状态
function check_gitee_tokens() {
  if (get_Storage("_gitee_usercode") != undefined) {
    if (get_Storage("_gitee_access_token") != undefined) {
      if (get_Cookies("_gitee_access_expires") == null) {
        refresh_gitee_token().then((res) => {
          set_Storage("_gitee_access_token", res.data.access_token);
          set_Cookies("_gitee_access_expires", true, res.data.expires_in);
          set_Storage("_gitee_refresh_token", res.data.refresh_token);
        });
      } else {
      }
    } else {
      get_gitee_token().then((res) => {
        set_Storage("_gitee_access_token", res.data.access_token);
        set_Cookies("_gitee_access_expires", true, res.data.expires_in);
        set_Storage("_gitee_refresh_token", res.data.refresh_token);
      });
    }
  }
}
//共享 Cookie 域名，不带协议，未配置时回退官网主域
function shared_cookie_domain_name() {
  const text = (process.env.VITE_COOKIE_DOMAIN || "")
    .trim()
    .replace(/^\.+/, "")
    .toLowerCase();
  return /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(text)
    ? text
    : "yuanshen.site";
}
//当前主机属于共享域时返回带点前缀的 Cookie domain
function shared_cookie_domain() {
  const domain = shared_cookie_domain_name();
  const host = window.location.hostname;
  return host === domain || host.endsWith(`.${domain}`)
    ? `.${domain}`
    : undefined;
}
//读取中转页写入的 60 秒共享凭证，供回调与嵌入 iframe 自动登录
function consume_shared_auth() {
  const raw = get_Cookies("_gitee_shared_auth");
  if (!raw) {
    return false;
  }
  const parts = raw.split(",");
  const expires_in = Number(parts[2]);
  if (
    parts.length !== 3 ||
    !parts[0] ||
    !parts[1] ||
    !Number.isFinite(expires_in) ||
    expires_in <= 0
  ) {
    return false;
  }
  set_Storage("_gitee_access_token", parts[0]);
  set_Cookies("_gitee_access_expires", true, expires_in);
  set_Storage("_gitee_refresh_token", parts[1]);
  return true;
}
//清理失效登录态，避免残留 code 让登录按钮反复尝试过期授权
function clear_stale_login() {
  localStorage.removeItem("_gitee_usercode");
  localStorage.removeItem("_gitee_access_token");
  localStorage.removeItem("_gitee_refresh_token");
  Cookies.remove("_gitee_access_expires");
  const options = { path: "/" };
  const domain = shared_cookie_domain();
  if (domain) {
    options.domain = domain;
  }
  Cookies.remove("_gitee_shared_auth", options);
}
export {
  create_notify,
  set_Cookies,
  set_Storage,
  get_Cookies,
  get_Storage,
  check_gitee_tokens,
  shared_cookie_domain_name,
  shared_cookie_domain,
  consume_shared_auth,
  clear_stale_login,
};
