import type { AreaItem, PluginConfig, TilesConfig } from 'src/types'
import _ from 'lodash'
import { createMapConfig, getMapPluginConfig } from './mapFactory'

/** 分层遮罩中可被选中的最小条目（带角色用于计数过滤）。 */
export interface OverlaySelectable {
  id?: string
  label?: string
  value?: string
  role?: string
  multiple?: boolean
  children?: OverlaySelectable[]
  chunks?: Array<{
    label?: string
    value?: string
    role?: string
    url?: string
    bounds?: unknown
  }>
}

/** 分层遮罩的一个地区分组。 */
export interface OverlaySection {
  area: Partial<AreaItem>
  overlays: OverlaySelectable[]
}

export interface OverlayBaseConfigInput {
  plugins: Record<string, PluginConfig>
  tiles: Record<string, TilesConfig>
  areaMapCode: Record<string, Partial<AreaItem>>
  overlayCode: string
}

const lodashTemplateOptions = {
  interpolate: /\{\{([\s\S]+?)\}\}/g,
}

/** 按当前底图展开插件配置，生成分层遮罩的基础数据（纯函数）。 */
export function buildOverlayBaseConfig({
  plugins,
  tiles,
  areaMapCode,
  overlayCode,
}: OverlayBaseConfigInput): OverlaySection[] {
  const overlayConfigList: OverlaySection[] = []

  for (const configAreaCode in plugins) {
    const overlayList: OverlaySelectable[] = []

    const { tilesConfig } = createMapConfig(tiles, configAreaCode)
    const configTilesCode = tilesConfig.code || ''
    // 如果底图不一致则不添加数据
    if (configTilesCode !== overlayCode) {
      continue
    }

    const configAreaData = areaMapCode[configAreaCode] || {}
    const configPluginConfig = getMapPluginConfig(plugins, configAreaCode)
    const configOverlay = Boolean(configPluginConfig.overlay)
    const configOptions = configOverlay
      ? configPluginConfig?.overlayConfig || {}
      : {}

    const globalUrlTemplate = configOptions.urlTemplate || ''
    const globalIdTemplate
      = configOptions.idTemplate || '{{groupValue}}#{{itemValue}}'
    const globalMultiple = configOptions.multiple
    const globalRole = configOptions.role || ''

    const configOverlayList = configOptions.overlays || []
    for (const configGroup of configOverlayList) {
      const groupLabel = configGroup.label || ''
      const groupValue = configGroup.value || ''
      const groupUrl = configGroup.url || ''
      const groupUrlTemplate = configGroup.urlTemplate || ''
      const groupBounds = configGroup.bounds
      const groupMultiple = configGroup.multiple
      const overlayMultiple = Boolean(groupMultiple ?? globalMultiple)
      const groupRole = configGroup.role || ''
      const overlayRole = groupRole || globalRole || ''

      const groupChildren = configGroup.children || []
      const overlayChildren: OverlaySelectable[] = []
      for (const configItem of groupChildren) {
        const itemLabel = configItem.label || ''
        const itemValue = configItem.value || ''
        const itemUrl = configItem.url || ''
        const itemUrlTemplate = configItem.urlTemplate || ''
        const itemChunks = configItem.chunks || [{}]
        const itemBounds = configItem.bounds

        // 叠层渲染数据
        const overlayDataPackItem = {
          groupLabel,
          groupValue,
          itemLabel,
          itemValue,
        }

        const overlayChunks: NonNullable<OverlaySelectable['chunks']> = []
        for (const configChunk of itemChunks) {
          const chunkLabel = configChunk.label || ''
          const chunkValue = configChunk.value || ''
          const chunkUrl = configChunk.url || ''
          const chunkBounds = configChunk.bounds

          // 叠层渲染数据
          const overlayDataPackChunk = {
            groupLabel,
            groupValue,
            itemLabel,
            itemValue,
            chunkLabel,
            chunkValue,
          }

          // 判断边界是否有效
          const overlayBounds = chunkBounds || itemBounds || groupBounds
          if (
            !overlayBounds
            || !_.isArray(overlayBounds)
            || overlayBounds.length !== 2
          ) {
            continue
          }

          // 判断地址是否存在
          let overlayUrl = chunkUrl || itemUrl || groupUrl
          if (!overlayUrl) {
            // 构造地图地址
            const overlayUrlTemplate
              = itemUrlTemplate || groupUrlTemplate || globalUrlTemplate || ''
            const overlayUrlRender = _.template(
              overlayUrlTemplate,
              lodashTemplateOptions,
            )
            overlayUrl = overlayUrlRender(overlayDataPackChunk)
          }

          if (!overlayUrl) {
            continue
          }

          overlayChunks.push({
            label: chunkLabel,
            value: chunkValue,
            role: overlayRole,
            url: overlayUrl,
            bounds: overlayBounds,
          })
        }

        // 判断是否有叠图配置
        if (!_.isArray(overlayChunks) || overlayChunks.length <= 0) {
          continue
        }

        // 自动生成 ID
        const overlayIdRender = _.template(
          globalIdTemplate,
          lodashTemplateOptions,
        )
        const overlayId = overlayIdRender(overlayDataPackItem)

        overlayChildren.push({
          id: overlayId,
          label: itemLabel,
          value: itemValue,
          role: overlayRole,
          chunks: overlayChunks,
        })
      }

      overlayList.push({
        label: groupLabel,
        value: groupValue,
        role: overlayRole,
        multiple: overlayMultiple,
        children: overlayChildren,
      })
    }

    // 如果为空则不加入数据
    if (!_.isEmpty(overlayList)) {
      overlayConfigList.push({
        area: configAreaData,
        overlays: overlayList,
      })
    }
  }

  return overlayConfigList
}

/** Quasar 选项格式转换：把条目的 id 写入 value。 */
export function toQuasarSelectionConfig(
  sections: OverlaySection[],
): OverlaySection[] {
  return _.chain(sections)
    .map((section) => {
      const sectionNew = _.cloneDeep(section)
      const sectionOverlays = _.chain(sectionNew.overlays)
        .map((group) => {
          const children = _.chain(group.children || [])
            .map((item) => {
              item.value = item.id || ''
              return item
            })
            .value()

          group.children = children
          return group
        })
        .value()

      sectionNew.overlays = sectionOverlays
      return sectionNew
    })
    .value()
}
