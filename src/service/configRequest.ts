import axios from 'axios'
import { isDev } from 'src/shared/buildEnv'
import { webConfigPreviewUrl, webConfigUrl } from 'src/shared/mapEndpoints'

function fetchConfig() {
  const url = !isDev
    ? `${webConfigUrl}?r=${Math.random()}`
    : `${webConfigPreviewUrl}?r=${Math.random()}`
  return axios
    .get(url)
    .then(res => res.data || {})
    .catch(() => ({}))
}

export { fetchConfig }
