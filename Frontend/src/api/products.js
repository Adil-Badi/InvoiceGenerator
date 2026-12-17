import api, { ensureXsrf } from './axios'

export async function getProducts() {
  const response = await api.get('/api/products')
  return response.data.products ?? []
}

export async function getProduct(id) {
  const response = await api.get(`/api/products/${id}`)
  return response.data.product
}

export async function createProduct(payload) {
  await ensureXsrf()
  const response = await api.post('/api/products', payload)
  return response.data
}

export async function updateProduct(id, payload) {
  await ensureXsrf()
  const response = await api.put(`/api/products/${id}`, payload)
  return response.data
}

export async function deleteProduct(id) {
  await ensureXsrf()
  const response = await api.delete(`/api/products/${id}`)
  return response.data
}
