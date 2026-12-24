// 统一时间工具（与客户端 Unity 侧方案对齐）
// - 存储与比较一律使用 Unix 秒级时间戳（整数）
// - 无时区信息的配置字符串与所有展示统一按北京时间（UTC+8，无夏令时）处理，
//   消除查看者本机时区带来的差异
// - 解析兼容三级策略：
//   1) 纯数字识别为 Unix 秒/毫秒时间戳，以 1e11 为阈值区分；
//   2) 固定格式优先匹配：ISO 8601 带时区、HTTP GMT 头（RFC 1123），正则识别后用
//      Date.UTC 纯算术换算，全程不经引擎的日期字符串解析，不依赖本机区域/语言；
//   3) 宽松兜底解析历史格式（yyyy/M/d、"YYYY-MM-DD HH:mm:ss"、MM/dd/yyyy，
//      首段 >12 时按 dd/MM 解释），一律按北京时间解释。
// - 展示时区固定为北京时间 UTC+8，直接从 UTC 分量取年月日时分秒，不依赖本机时区与 Quasar 区域设置。

// 秒/毫秒阈值：秒级时间戳到 5138 年也不会达到 1e11，毫秒级均远大于它
const numericTsThreshold = 1e11
// 北京时间相对 UTC 的固定偏移（秒）
const beijingOffsetSec = 8 * 3600

function _fromNumber(n: unknown) {
  if (typeof n !== 'number' || !Number.isFinite(n))
    return null
  const sec = Math.abs(n) < numericTsThreshold
    ? n
    : Math.floor(n / 1000)
  return sec > 0
    ? sec
    : null
}

// 固定格式层：正则识别 + Date.UTC 算术换算。
// 刻意不走 Date.parse——ECMA 只规范了 ISO 子集，RFC 1123 仅是引擎间事实标准；
// 手工换算后，结果只由输入本身决定，与引擎实现和本机设置彻底无关。

const monthIndex: Record<string, number> = {
  Jan: 1,
  Feb: 2,
  Mar: 3,
  Apr: 4,
  May: 5,
  Jun: 6,
  Jul: 7,
  Aug: 8,
  Sep: 9,
  Oct: 10,
  Nov: 11,
  Dec: 12,
}

// HTTP 日期头（RFC 1123 / RFC 9110 IMF-fixdate）：Tue, 01 May 2024 04:00:00 GMT
const httpDateRe
  = /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), (\d{2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4}) (\d{2}):(\d{2}):(\d{2}) GMT$/

function _tryParseHttpDate(text: string) {
  const m = httpDateRe.exec(text)
  if (!m)
    return null
  const d = +m[1]
  const mo = monthIndex[m[2]]
  if (mo == null || d < 1 || d > 31 || +m[4] > 23 || +m[5] > 59 || +m[6] > 59) {
    return null
  }
  return Math.floor(Date.UTC(+m[3], mo - 1, d, +m[4], +m[5], +m[6]) / 1000)
}

// ISO 8601 date-time 且必须自带时区：
// 2024-05-01T12:00:00Z / ...t12:00:00.123456z / ...T12:00:00+08:00 / ...+0800
const isoTsRe
  = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(?:(Z)|([+-])(\d{2}):?(\d{2}))$/i

function _tryParseIso(text: string) {
  const m = isoTsRe.exec(text)
  if (!m)
    return null
  const mo = +m[2]
  const d = +m[3]
  if (
    mo < 1
    || mo > 12
    || d < 1
    || d > 31
    || +m[4] > 23
    || +m[5] > 59
    || +m[6] > 60
  ) {
    return null
  }
  // 小数秒截断到毫秒（ISO 允许任意位数，秒级存储只需 ms 参与进位）
  const fracMs = Number((m[7] || '0').slice(0, 3).padEnd(3, '0'))
  let ms = Date.UTC(+m[1], mo - 1, d, +m[4], +m[5], +m[6], fracMs)
  if (!m[8]) {
    // 自带数字偏移 +/-HH:mm 或 +/-HHMM：减去偏移得到 UTC 时刻
    const offMin = +m[10] * 60 + +m[11]
    ms -= m[9] === '+'
      ? offMin * 60000
      : -offMin * 60000
  }
  return Math.floor(ms / 1000)
}

// 宽松兜底：历史格式，按本机时区解释；可选时间部分 HH:mm 或 HH:mm:ss
const timePart = '(?:[T\\s](\\d{1,2}):(\\d{2})(?::(\\d{2}))?(?:\\.\\d+)?)?'
const looseFormatRes = [
  // 年开头：2024/5/1、2024-05-01、2024.5.1、2024-05-01 12:00:00、2024年5月1日
  new RegExp(
    `^(\\d{4})[\\-/\\.年](\\d{1,2})[\\-/\\.月](\\d{1,2})日?${timePart}$`,
  ),
  // 月/日/年：5/1/2024、05/01/2024 12:00 —— 首段 >12 时视为 日/月/年（兼容 dd/MM 历史数据）
  new RegExp(`^(\\d{1,2})/(\\d{1,2})/(\\d{4})${timePart}$`),
]

function _buildBeijingDate(y: number, mo: number, d: number, h = 0, mi = 0, s = 0) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 59) {
    return null
  }
  const ms = Date.UTC(y, mo - 1, d, h, mi, s) - beijingOffsetSec * 1000
  return Number.isFinite(ms)
    ? Math.floor(ms / 1000)
    : null
}

function _tryParseLoose(text: string) {
  let m = looseFormatRes[0].exec(text)
  if (m) {
    return _buildBeijingDate(
      +m[1],
      +m[2],
      +m[3],
      +(m[4] || 0),
      +(m[5] || 0),
      +(m[6] || 0),
    )
  }
  m = looseFormatRes[1].exec(text)
  if (m) {
    let mo = +m[1]
    let d = +m[2]
    if (mo > 12 && d <= 12) {
      [mo, d] = [d, mo] // 首段超出月份范围，按 dd/MM 解释
    }
    return _buildBeijingDate(
      +m[3],
      mo,
      d,
      +(m[4] || 0),
      +(m[5] || 0),
      +(m[6] || 0),
    )
  }
  return null
}

/**
 * 任意输入 → Unix 秒级时间戳（整数）；无法识别返回 null。
 * 顺序：数字 → 固定格式（ISO/GMT，按自带时区）→ 宽松历史格式（北京时间）
 */
function toUnixSeconds(val: unknown) {
  if (val == null || val === '')
    return null
  if (val instanceof Date)
    return _fromNumber(val.getTime())
  if (typeof val === 'number')
    return _fromNumber(val)
  const text = String(val).trim()
  if (!text)
    return null
  if (/^-?\d+$/.test(text))
    return _fromNumber(Number(text))
  return _tryParseIso(text) ?? _tryParseHttpDate(text) ?? _tryParseLoose(text)
}

/** 写入用：转纯数字秒级字符串；无法识别返回空串 */
function toTimestampString(val: unknown) {
  const sec = toUnixSeconds(val)
  return sec == null
    ? ''
    : String(sec)
}

/** 展示用：任意输入 → 北京时间文本（唯一格式化出口，不依赖本机时区） */
function formatTimestamp(val: unknown, pattern = 'YYYY-MM-DD HH:mm:ss') {
  const sec = toUnixSeconds(val)
  if (sec == null) {
    return '未知时间'
  }
  // 加上 8 小时后取 ISO 的 UTC 字段，即北京时间墙钟值，自带补零
  const iso = new Date((sec + beijingOffsetSec) * 1000).toISOString()
  const yyyy = iso.slice(0, 4)
  const mo = iso.slice(5, 7)
  const day = iso.slice(8, 10)
  const hour = iso.slice(11, 13)
  const min = iso.slice(14, 16)
  const second = iso.slice(17, 19)
  return pattern
    .replace('YYYY', yyyy)
    .replace('MM', mo)
    .replace('M', String(+mo))
    .replace('DD', day)
    .replace('D', String(+day))
    .replace('HH', hour)
    .replace('H', String(+hour))
    .replace('mm', min)
    .replace('m', String(+min))
    .replace('ss', second)
    .replace('s', String(+second))
}

export {
  formatTimestamp,
  toTimestampString,
  toUnixSeconds,
}
