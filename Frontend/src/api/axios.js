import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
})

let unauthorizedHandler = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const requestUrl = error.config?.url || ''

    // Ignore expected 401 checks during initial session lookup or login attempts
    const isAuthProbe =
      requestUrl.endsWith('/api/user') ||
      requestUrl.endsWith('/api/login') ||
      requestUrl.endsWith('/api/register')

    if (status === 401 && !isAuthProbe && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler()
    }

    return Promise.reject(error)
  },
)

export async function ensureCsrfCookie() {
    await axios.get('/sanctum/csrf-cookie', {
        withCredentials: true,
        withXSRFToken: true,
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
        },
    });
}

export async function ensureXsrf() {
  if (!document.cookie.includes('XSRF-TOKEN=')) {
    await ensureCsrfCookie()
  }
}

export default api
