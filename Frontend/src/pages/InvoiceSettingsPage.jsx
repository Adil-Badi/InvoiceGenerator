import { useEffect, useState } from 'react'
import { getInvoiceSettings, updateInvoiceSettings } from '../api/invoiceSettings'

const CURRENCY_OPTIONS = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY', 'SGD']

export function InvoiceSettingsPage() {
  const [businessName, setBusinessName] = useState('')
  const [businessEmail, setBusinessEmail] = useState('')
  const [businessPhone, setBusinessPhone] = useState('')
  const [businessAddress, setBusinessAddress] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [invoicePrefix, setInvoicePrefix] = useState('INV')
  const [startingInvoiceNumber, setStartingInvoiceNumber] = useState('1')
  const [defaultTaxPercentage, setDefaultTaxPercentage] = useState('0.00')

  const [existingLogoUrl, setExistingLogoUrl] = useState(null)
  const [logoFile, setLogoFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [removeLogo, setRemoveLogo] = useState(false)

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState({})
  const [generalError, setGeneralError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let active = true

    getInvoiceSettings()
      .then((settings) => {
        if (!active || !settings) return
        setBusinessName(settings.business_name || '')
        setBusinessEmail(settings.business_email || '')
        setBusinessPhone(settings.business_phone || '')
        setBusinessAddress(settings.business_address || '')
        setCurrency(settings.currency || 'USD')
        setInvoicePrefix(settings.invoice_prefix || 'INV')
        setStartingInvoiceNumber(String(settings.starting_invoice_number ?? 1))
        setDefaultTaxPercentage(
          settings.default_tax_percentage !== null &&
            settings.default_tax_percentage !== undefined
            ? String(settings.default_tax_percentage)
            : '',
        )
        setExistingLogoUrl(settings.business_logo_url || null)
      })
      .catch(() => {
        if (active) {
          setGeneralError('Failed to load invoice settings.')
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0] || null
    setErrors((prev) => ({ ...prev, business_logo: undefined }))

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }

    if (!file) {
      setLogoFile(null)
      return
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      setLogoFile(null)
      setErrors((prev) => ({
        ...prev,
        business_logo: ['Please select a JPG, PNG, or WEBP image file.'],
      }))
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setLogoFile(null)
      setErrors((prev) => ({
        ...prev,
        business_logo: ['The business logo must not exceed 2 MB.'],
      }))
      return
    }

    setLogoFile(file)
    setRemoveLogo(false)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleRemoveLogo = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }
    setLogoFile(null)
    setExistingLogoUrl(null)
    setRemoveLogo(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})
    setGeneralError('')
    setSuccessMessage('')

    const clientErrors = {}
    if (!businessName.trim()) {
      clientErrors.business_name = ['The business name field is required.']
    }
    if (!invoicePrefix.trim()) {
      clientErrors.invoice_prefix = ['The invoice prefix field is required.']
    }
    if (!startingInvoiceNumber || Number(startingInvoiceNumber) < 1) {
      clientErrors.starting_invoice_number = [
        'Starting invoice number must be at least 1.',
      ]
    }
    if (
      defaultTaxPercentage.trim() !== '' &&
      (!/^\d+(\.\d{1,2})?$/.test(defaultTaxPercentage.trim()) ||
        Number(defaultTaxPercentage) > 100)
    ) {
      clientErrors.default_tax_percentage = [
        'Enter a tax percentage between 0 and 100 (up to 2 decimal places).',
      ]
    }

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors)
      return
    }

    setSubmitting(true)

    const formData = new FormData()
    formData.append('business_name', businessName.trim())
    if (businessEmail.trim()) formData.append('business_email', businessEmail.trim())
    if (businessPhone.trim()) formData.append('business_phone', businessPhone.trim())
    if (businessAddress.trim()) formData.append('business_address', businessAddress.trim())
    formData.append('currency', currency.trim() || 'USD')
    formData.append('invoice_prefix', invoicePrefix.trim())
    formData.append('starting_invoice_number', String(parseInt(startingInvoiceNumber, 10)))
    if (defaultTaxPercentage.trim() !== '') {
      formData.append('default_tax_percentage', defaultTaxPercentage.trim())
    }
    if (logoFile) {
      formData.append('business_logo', logoFile)
    } else if (removeLogo) {
      formData.append('remove_logo', '1')
    }

    try {
      const result = await updateInvoiceSettings(formData)
      const saved = result.settings

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
        setPreviewUrl(null)
      }
      setLogoFile(null)
      setRemoveLogo(false)
      setExistingLogoUrl(saved?.business_logo_url || null)
      setSuccessMessage(result.message || 'Invoice settings saved successfully.')
    } catch (error) {
      const data = error.response?.data
      if (error.response?.status === 422 && data?.errors) {
        setErrors(data.errors)
        setGeneralError(data.message || 'Please fix the highlighted fields.')
      } else {
        setGeneralError(
          data?.message || 'Unable to save invoice settings. Please try again.',
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  const displayedLogo = previewUrl || existingLogoUrl

  return (
    <div style={{ maxWidth: '760px' }}>
      <div className="mb-4">
        <h1 className="h3 fw-bold mb-1">Invoice Settings</h1>
        <p className="text-muted mb-0">
          Configure your business details, logo, currency, and invoice numbering.
        </p>
      </div>

      {successMessage && (
        <div
          className="alert alert-success alert-dismissible fade show"
          role="alert"
        >
          {successMessage}
          <button
            type="button"
            className="btn-close"
            aria-label="Close"
            onClick={() => setSuccessMessage('')}
          />
        </div>
      )}

      {generalError && (
        <div
          className="alert alert-danger alert-dismissible fade show"
          role="alert"
        >
          {generalError}
          <button
            type="button"
            className="btn-close"
            aria-label="Close"
            onClick={() => setGeneralError('')}
          />
        </div>
      )}

      <div className="app-card">
        <div className="p-3 p-sm-4">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary mb-2" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="text-muted mb-0">Loading settings...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <h2 className="h5 mb-3">Business Information</h2>

              <div className="row g-3 mb-4">
                <div className="col-12">
                  <label htmlFor="business-name" className="form-label">
                    Business Name <span className="text-danger">*</span>
                  </label>
                  <input
                    id="business-name"
                    type="text"
                    className={`form-control ${errors.business_name ? 'is-invalid' : ''}`}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    required
                    disabled={submitting}
                  />
                  {errors.business_name && (
                    <div className="invalid-feedback">{errors.business_name[0]}</div>
                  )}
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="business-email" className="form-label">
                    Business Email
                  </label>
                  <input
                    id="business-email"
                    type="email"
                    className={`form-control ${errors.business_email ? 'is-invalid' : ''}`}
                    value={businessEmail}
                    onChange={(e) => setBusinessEmail(e.target.value)}
                    disabled={submitting}
                  />
                  {errors.business_email && (
                    <div className="invalid-feedback">{errors.business_email[0]}</div>
                  )}
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="business-phone" className="form-label">
                    Business Phone
                  </label>
                  <input
                    id="business-phone"
                    type="text"
                    className={`form-control ${errors.business_phone ? 'is-invalid' : ''}`}
                    value={businessPhone}
                    onChange={(e) => setBusinessPhone(e.target.value)}
                    disabled={submitting}
                  />
                  {errors.business_phone && (
                    <div className="invalid-feedback">{errors.business_phone[0]}</div>
                  )}
                </div>

                <div className="col-12">
                  <label htmlFor="business-address" className="form-label">
                    Business Address
                  </label>
                  <textarea
                    id="business-address"
                    rows="3"
                    className={`form-control ${errors.business_address ? 'is-invalid' : ''}`}
                    value={businessAddress}
                    onChange={(e) => setBusinessAddress(e.target.value)}
                    disabled={submitting}
                  />
                  {errors.business_address && (
                    <div className="invalid-feedback">{errors.business_address[0]}</div>
                  )}
                </div>

                <div className="col-12">
                  <label htmlFor="business-logo" className="form-label">
                    Business Logo
                  </label>
                  <input
                    id="business-logo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className={`form-control ${errors.business_logo ? 'is-invalid' : ''}`}
                    onChange={handleLogoChange}
                    disabled={submitting}
                  />
                  <div className="form-text">
                    Allowed formats: JPG, PNG, WEBP. Maximum size: 2 MB.
                  </div>
                  {errors.business_logo && (
                    <div className="invalid-feedback d-block">
                      {errors.business_logo[0]}
                    </div>
                  )}

                  {displayedLogo && (
                    <div className="mt-3 p-3 bg-light border rounded d-flex flex-wrap align-items-center gap-3">
                      <img
                        src={displayedLogo}
                        alt="Business Logo Preview"
                        className="bg-white border rounded p-1"
                        style={{ maxHeight: '72px', maxWidth: '180px', objectFit: 'contain' }}
                      />
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={handleRemoveLogo}
                        disabled={submitting}
                      >
                        Remove Logo
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <hr className="my-4" />

              <h2 className="h5 mb-3">Invoice Defaults</h2>

              <div className="row g-3 mb-4">
                <div className="col-12 col-md-4">
                  <label htmlFor="currency" className="form-label">
                    Currency <span className="text-danger">*</span>
                  </label>
                  <select
                    id="currency"
                    className={`form-select ${errors.currency ? 'is-invalid' : ''}`}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    disabled={submitting}
                  >
                    {CURRENCY_OPTIONS.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  {errors.currency && (
                    <div className="invalid-feedback">{errors.currency[0]}</div>
                  )}
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="invoice-prefix" className="form-label">
                    Invoice Prefix <span className="text-danger">*</span>
                  </label>
                  <input
                    id="invoice-prefix"
                    type="text"
                    className={`form-control ${errors.invoice_prefix ? 'is-invalid' : ''}`}
                    value={invoicePrefix}
                    onChange={(e) => setInvoicePrefix(e.target.value)}
                    placeholder="INV"
                    required
                    disabled={submitting}
                  />
                  {errors.invoice_prefix && (
                    <div className="invalid-feedback">{errors.invoice_prefix[0]}</div>
                  )}
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="starting-invoice-number" className="form-label">
                    Starting Invoice Number <span className="text-danger">*</span>
                  </label>
                  <input
                    id="starting-invoice-number"
                    type="number"
                    min="1"
                    step="1"
                    className={`form-control ${errors.starting_invoice_number ? 'is-invalid' : ''}`}
                    value={startingInvoiceNumber}
                    onChange={(e) => setStartingInvoiceNumber(e.target.value)}
                    required
                    disabled={submitting}
                  />
                  {errors.starting_invoice_number && (
                    <div className="invalid-feedback">
                      {errors.starting_invoice_number[0]}
                    </div>
                  )}
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="default-tax" className="form-label">
                    Default Tax Percentage (%)
                  </label>
                  <input
                    id="default-tax"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    className={`form-control ${errors.default_tax_percentage ? 'is-invalid' : ''}`}
                    value={defaultTaxPercentage}
                    onChange={(e) => setDefaultTaxPercentage(e.target.value)}
                    placeholder="0.00"
                    disabled={submitting}
                  />
                  {errors.default_tax_percentage && (
                    <div className="invalid-feedback">
                      {errors.default_tax_percentage[0]}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary w-100 w-sm-auto px-4"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                      aria-hidden="true"
                    />
                    Saving Settings...
                  </>
                ) : (
                  'Save Settings'
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
