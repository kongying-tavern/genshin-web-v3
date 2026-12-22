/**
 * URL 点位操作
 *
 * 进入方式：
 *   ?id=123            按点位 ID 定位，加载对应物品图层并打开弹窗
 *   ?x=...&y=...&z=...  按坐标定位（z 为缩放级别，可省略）
 *   ?mark=123,456      批量标记点位为已完成，可与定位参数一起使用
 *
 * 与页面解耦：页面通过 hooks 注入自身依赖（弹窗 DOM、弹窗打开回调、loading 状态）。
 */

import { map, mapLayerMap } from "src/api/map_obj";
import {
  query_itemlayer_byid,
  query_itemlayer_infolist,
} from "src/service/base_request";
import { layergroup_register, layer_mark } from "src/api/layer";

const MAX_MAP_RETRY = 50;
const MAP_RETRY_INTERVAL = 100;

function parse_mark_ids(mark) {
  const values = Array.isArray(mark) ? mark : [mark];
  const ids = values
    .flatMap((value) => (value ?? "").split(","))
    .map((value) => value.trim())
    .filter((value) => /^\d+$/.test(value))
    .map(Number)
    .filter((id) => Number.isSafeInteger(id) && id > 0);
  return [...new Set(ids)];
}

/**
 * 解析 URL query，返回定位目标。id 优先于 x/y/z。
 * @param {Object} query
 * @returns {{type:'id', value:*} | {type:'position', x:*, y:*, z:*} | null}
 */
export function parse_url_target(query) {
  if (!query) return null;

  const hasId = query.id !== undefined && query.id !== null && query.id !== "";
  const hasXY =
    query.x !== undefined &&
    query.y !== undefined &&
    query.x !== "" &&
    query.y !== "";

  if (hasId) return { type: "id", value: query.id };
  if (hasXY) return { type: "position", x: query.x, y: query.y, z: query.z };
  return null;
}

/**
 * 创建 URL 定位控制器。
 * @param {Object} hooks
 * @param {Function} hooks.getPopupDom    返回弹窗容器 DOM，用于 bindPopup
 * @param {Function} hooks.onPopupOpen    弹窗打开时回调，签名 (e, layergroup)
 * @param {Function} hooks.setLoading     设置页面 loading 状态，签名 (boolean)
 * @param {Function} hooks.getItemIcon    按 item 信息取图标 URL，签名 (item) => string
 * @param {Function} hooks.markCompleted  保存已完成点位，签名 (ids)
 */
export function createUrlTargetController(hooks = {}) {
  let currentTarget = null;
  let pendingFocus = false;
  let loading = false;

  const setLoading = (value) => {
    loading = value;
    hooks.setLoading?.(value);
  };

  // 按坐标定位
  function focusByPosition(x, y, z) {
    const lat = Number(x);
    const lng = Number(y);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const zoom =
      z !== undefined && z !== "" && Number.isFinite(Number(z)) ? Number(z) : 0;
    map.value?.flyTo([lat, lng], zoom);
  }

  async function focusById(target) {
    const markerId = Number(target.value);
    if (!Number.isFinite(markerId)) return;
    const isCurrent = () => target === currentTarget;
    map.value.closePopup();
    setLoading(true);
    let scheduled = false;
    try {
      const response = await query_itemlayer_byid({ markerIdList: [markerId] });
      const marker = response?.data?.data?.[0];
      if (!isCurrent() || !marker) return;

      const group = await loadMarkerGroup(marker, isCurrent);
      if (!isCurrent() || !group || !map.value) return;
      const layer = group
        .getLayers()
        .find((layer) => Number(layer.options.data.id) === markerId);
      if (!layer) return;

      if (!map.value.hasLayer(group)) map.value.addLayer(group);
      revealMarker(layer, map.value, isCurrent);
      scheduled = true;
    } catch {
      // 请求失败时由请求层显示提示。
    } finally {
      if (isCurrent()) {
        if (!scheduled) currentTarget = null;
        setLoading(false);
      }
    }
  }

  // 加载或复用点位所属物品图层。
  async function loadMarkerGroup(marker, isCurrent) {
    const itemInfo = (marker.itemList || [])[0] || {};
    const itemId = itemInfo.itemId;
    if (itemId == null) return;
    const cached = mapLayerMap.value.get(itemId);
    if (cached) return cached;

    const response = await query_itemlayer_infolist({
      typeIdList: [],
      areaIdList: [],
      itemIdList: [itemId],
      getBeta: 0,
    });
    const data = response?.data?.data;
    if (!isCurrent() || !Array.isArray(data) || data.length === 0) return;
    const loaded = mapLayerMap.value.get(itemId);
    if (loaded) return loaded;

    // iconId 是图标记录 id，不是图片编号，必须和正常点选链路一样经
    // icon_list 映射成真实 url，否则会取到别的物品图标。
    const iconUrl =
      hooks.getItemIcon?.(itemInfo) ??
      "https://assets.yuanshen.site/icons/-1.png";

    const group = layergroup_register(true, data, iconUrl);
    const marked = new Set(
      JSON.parse(localStorage.getItem("marked_layers") || "[]"),
    );
    group.eachLayer((layer) => {
      layer.bindPopup(hooks.getPopupDom?.(), { offset: L.point(0, -35) });
      layer.on({ popupopen: (e) => hooks.onPopupOpen?.(e, group) });
      if (marked.has(layer.options.data.id)) layer_mark(layer);
    });
    mapLayerMap.value.set(itemId, group);
    return group;
  }

  function revealMarker(layer, mapInstance, isCurrent) {
    const pos = String(layer.options.data.position || "")
      .split(",")
      .map(Number);
    const canReveal = () =>
      isCurrent() && map.value === mapInstance && !layer._popup?.isOpen();

    const reveal = () => {
      if (!canReveal()) return;
      // 点位隐藏在聚合簇里时，先展开最外层可见的父簇，再打开详情。
      if (!layer._icon) {
        let cluster = layer.__parent;
        while (cluster && !cluster._icon && cluster.__parent) {
          cluster = cluster.__parent;
        }
        if (typeof cluster?.spiderfy === "function") {
          cluster.spiderfy();
          // 本项目的 clusterShow 不会恢复点位透明度。
          const children = cluster.getAllChildMarkers?.() ?? [];
          children.forEach((marker) => marker.setOpacity?.(1));
        }
      }
      layer.openPopup();
    };

    if (pos.length !== 2 || !pos.every(Number.isFinite)) {
      reveal();
      return;
    }
    const targetZoom = Math.max(mapInstance.getZoom(), 1);
    mapInstance.flyTo(pos, targetZoom);
    // 等飞行动画和重新聚合结束后再打开详情。
    let tries = 0;
    let settledTicks = 0;
    const waitSettle = () => {
      if (!canReveal()) return;
      const center = mapInstance.getCenter();
      const zoom = mapInstance.getZoom();
      const settled =
        Math.abs(center.lat - pos[0]) < 2 &&
        Math.abs(center.lng - pos[1]) < 2 &&
        Math.abs(zoom - targetZoom) < 0.05;
      settledTicks = settled ? settledTicks + 1 : 0;
      if (settledTicks >= 6 || tries >= 80) {
        reveal();
        return;
      }
      tries += 1;
      setTimeout(waitSettle, 100);
    };
    setTimeout(waitSettle, 100);
  }

  /**
   * 合并路由 query 与 URL hash 中的参数。
   * Toy 构建用 hash 路由，正确格式是 #/?id=10；但 dev/网页版用 history 路由，
   * 此时 `?id=10` 必须放在 `#` 之前。为了让同一个链接在两种模式下都能用，
   * 路由 query 中没有的参数从 location.hash 的 `?` 之后兜底解析。
   */
  function resolveQuery(query) {
    const resolved = query && typeof query === "object" ? { ...query } : {};
    try {
      const hash = window.location.hash || "";
      const qIndex = hash.indexOf("?");
      if (qIndex >= 0) {
        const params = new URLSearchParams(hash.slice(qIndex + 1));
        for (const key of new Set(params.keys())) {
          if (
            resolved[key] === undefined ||
            resolved[key] === null ||
            resolved[key] === ""
          ) {
            const values = params.getAll(key);
            resolved[key] =
              key === "mark" ? values : (values.find(Boolean) ?? "");
          }
        }
      }
    } catch (e) {
      // location 不可用时保持路由解析结果
    }
    return resolved;
  }

  /**
   * 导航时传入 query，底图就绪时继续处理待定位点位。
   */
  function apply(query) {
    if (query === undefined) {
      if (map.value) focusWhenReady(currentTarget);
      return;
    }
    const resolved = resolveQuery(query);
    const ids = parse_mark_ids(resolved.mark);
    if (ids.length > 0) hooks.markCompleted?.(ids);

    const target = parse_url_target(resolved);
    if (JSON.stringify(target) === JSON.stringify(currentTarget)) return;
    currentTarget = target;
    pendingFocus = target !== null;
    if (loading) setLoading(false);
    focusWhenReady(target);
  }

  function focusWhenReady(target, retry = 0) {
    if (!pendingFocus || target !== currentTarget) return;
    if (!map.value) {
      if (retry < MAX_MAP_RETRY) {
        setTimeout(() => focusWhenReady(target, retry + 1), MAP_RETRY_INTERVAL);
      }
      return;
    }
    pendingFocus = false;
    if (target.type === "id") {
      focusById(target);
    } else {
      focusByPosition(target.x, target.y, target.z);
    }
  }

  return { apply };
}
