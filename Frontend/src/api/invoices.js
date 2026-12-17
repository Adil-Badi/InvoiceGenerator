import api, { ensureXsrf } from './axios'

export async function createInvoice(payload) {
  await ensureXsrf()
  const response = await api.post('/api/invoices', payload)
  return response.data
}
