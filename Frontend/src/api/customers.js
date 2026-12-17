import api, { ensureCsrfCookie } from './axios'

async function ensureXsrf() {
  if (!document.cookie.includes('XSRF-TOKEN=')) {
    await ensureCsrfCookie()
  }
}

export async function getCustomers() {
  const response = await api.get('/api/customers')
  return response.data.customers ?? []
}

export async function getCustomer(id) {
  const response = await api.get(`/api/customers/${id}`)
  return response.data.customer
}

export async function createCustomer(payload) {
  await ensureXsrf()
  const response = await api.post('/api/customers', payload)
  return response.data
}

export async function updateCustomer(id, payload) {
  await ensureXsrf()
  const response = await api.put(`/api/customers/${id}`, payload)
  return response.data
}

export async function deleteCustomer(id) {
  await ensureXsrf()
  const response = await api.delete(`/api/customers/${id}`)
  return response.data
}
