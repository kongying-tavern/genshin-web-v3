import axios from 'axios'
import { apiBase } from 'src/shared/buildEnv'
import { createNotify } from '../utils/notify'

const api = axios.create({
  baseURL: `${apiBase}/api`,
})

api.interceptors.response.use(
  (res) => {
    if (res.data.errorStatus != 200) {
      createNotify(`${res.data.code} ${res.data.message}`, 'negative')
      return Promise.reject(new Error(`${res.data.message}`))
    }
    return res
  },
  (error) => {
    if (error.response) {
      createNotify(
        `${error.response.status} ${error.response.statusText}`,
        'negative',
      )
    }
    else if (error.request) {
      createNotify('链接失败，请稍后重试', 'negative')
    }
    else {
      createNotify(error.message, 'negative')
    }
  },
)

export { api }
