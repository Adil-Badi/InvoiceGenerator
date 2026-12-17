import api, { ensureXsrf } from './axios'

export async function getInvoices() {
  const response = await api.get('/api/invoices')
  return response.data.invoices ?? []
}

export async function getInvoice(id) {
  const response = await api.get(`/api/invoices/${id}`)
  return response.data
}

export async function createInvoice(payload) {
  await ensureXsrf()
  const response = await api.post('/api/invoices', payload)
  return response.data
}

export async function downloadInvoicePdf(id, invoiceNumber) {
  const response = await api.get(`/api/invoices/${id}/pdf`, {
    responseType: 'blob',
    headers: {
      Accept: 'application/pdf',
    },
  })

  const disposition = response.headers['content-disposition'] || ''
  const match = disposition.match(/filename="?([^"]+)"?/i)
  const fallbackName = `invoice-${invoiceNumber || id}.pdf`
  const filename = match?.[1] || fallbackName

  const blob = new Blob([response.data], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
