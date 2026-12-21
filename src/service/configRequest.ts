import axios from 'axios'
import { webConfigPreviewUrl, webConfigUrl } from 'src/shared/mapEndpoints'

function fetchConfig() {
  const url = !import.meta.env.DEV
    ? `${webConfigUrl}?r=${Math.random()}`
    : `${webConfigPreviewUrl}?r=${Math.random()}`
  return axios
    .get(url)
    .then(res => res.data || {})
    .catch(() => ({}))
}

export { fetchConfig }
