import type { Method } from 'axios'
import { api } from './api'

function defaultRequest(url: string, data: unknown, method: Method = 'post') {
  return api({
    method,
    url,
    data: JSON.stringify(data),
    headers: {
      'Content-Type': 'application/json',
    },
  })
}
function queryArea(data: unknown) {
  return defaultRequest('/area/get/list', data)
}
function queryType(self: number, data: unknown) {
  return defaultRequest(`/item_type/get/list/${self}`, data)
}
function queryItemList(data: unknown) {
  return defaultRequest(`/item/get/list`, data)
}
function queryItemLayerInfoList(data: unknown) {
  return defaultRequest(`/marker/get/list_byinfo`, data)
}
function queryItemLayerById(data: unknown) {
  return defaultRequest(`/marker/get/list_byid`, data)
}
function queryIconList(data: unknown) {
  return defaultRequest(`/icon/get/list`, data)
}
function clearCache() {
  return defaultRequest(`/cache/item`, undefined, 'delete')
}

export {
  clearCache,
  queryArea,
  queryIconList,
  queryItemLayerById,
  queryItemLayerInfoList,
  queryItemList,
  queryType,
}
