/** 地区 code 转 CSS 类名片段。 */
export function getCssCode(code = ''): string {
  return (code || '').replace(/:/gu, '_')
}
