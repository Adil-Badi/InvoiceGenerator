import api, { ensureXsrf } from './axios'

export async function getInvoiceSettings() {
  const response = await api.get('/api/invoice-settings')
  return response.data.settings
}

export async function getInvoiceSettingsWithNextNumber() {
  const response = await api.get('/api/invoice-settings')
  return {
    settings: response.data.settings,
    nextInvoiceNumber: response.data.next_invoice_number,
  }
}

export async function updateInvoiceSettings(formData) {
  await ensureXsrf()
  formData.append('_method', 'PUT')

  const response = await api.post('/api/invoice-settings', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })

  return response.data
}
