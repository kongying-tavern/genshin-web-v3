import axios from 'axios'
import { webConfigPreviewUrl, webConfigUrl } from 'src/shared/constants'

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
