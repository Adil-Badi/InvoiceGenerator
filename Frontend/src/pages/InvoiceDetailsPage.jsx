import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { downloadInvoicePdf, getInvoice } from '../api/invoices'

export function InvoiceDetailsPage() {
  const { id } = useParams()
  const location = useLocation()

  const [invoice, setInvoice] = useState(null)
  const [business, setBusiness] = useState(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [successMessage, setSuccessMessage] = useState(
    location.state?.successMessage || '',
  )

  useEffect(() => {
    let active = true

    getInvoice(id)
      .then((data) => {
        if (active) {
          setInvoice(data.invoice)
          setBusiness(data.business)
        }
      })
      .catch((error) => {
        if (active) {
          const message =
            error.response?.status === 403
              ? 'You do not have permission to view this invoice.'
              : error.response?.status === 404
                ? 'Invoice not found.'
                : 'Failed to load invoice details.'
          setErrorMessage(message)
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
  }, [id])

  const handleDownloadPdf = async () => {
    if (!invoice) return
    setDownloadError('')
    setDownloading(true)
    try {
      await downloadInvoicePdf(invoice.id, invoice.invoice_number)
    } catch {
      setDownloadError('Unable to download invoice PDF. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary mb-2" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="text-muted mb-0">Loading invoice details...</p>
      </div>
    )
  }

  if (errorMessage) {
    return (
      <div style={{ maxWidth: '720px' }}>
        <div className="alert alert-danger" role="alert">
          {errorMessage}
        </div>
        <Link to="/invoices" className="btn btn-outline-secondary">
          Back to Invoices
        </Link>
      </div>
    )
  }

  if (!invoice) {
    return null
  }

  return (
    <div style={{ maxWidth: '900px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Invoice {invoice.invoice_number}</h1>
          <p className="text-muted mb-0">Saved invoice record and calculations.</p>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleDownloadPdf}
            disabled={downloading}
          >
            {downloading ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                />
                Generating PDF...
              </>
            ) : (
              'Download PDF'
            )}
          </button>
          <Link to="/invoices" className="btn btn-outline-secondary">
            Back to Invoices
          </Link>
        </div>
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

      {downloadError && (
        <div
          className="alert alert-danger alert-dismissible fade show"
          role="alert"
        >
          {downloadError}
          <button
            type="button"
            className="btn-close"
            aria-label="Close"
            onClick={() => setDownloadError('')}
          />
        </div>
      )}

      <div className="card shadow-sm">
        <div className="card-body p-4 p-md-5">
          <div className="row g-4 border-bottom pb-4 mb-4">
            <div className="col-12 col-md-7">
              {business?.business_logo_url && (
                <div className="mb-3">
                  <img
                    src={business.business_logo_url}
                    alt={`${business.business_name} Logo`}
                    style={{ maxHeight: '72px', maxWidth: '200px', objectFit: 'contain' }}
                  />
                </div>
              )}
              <h2 className="h5 fw-bold mb-1">{business?.business_name}</h2>
              {business?.business_address && (
                <div className="text-muted small" style={{ whiteSpace: 'pre-line' }}>
                  {business.business_address}
                </div>
              )}
              {business?.business_email && (
                <div className="text-muted small">{business.business_email}</div>
              )}
              {business?.business_phone && (
                <div className="text-muted small">{business.business_phone}</div>
              )}
            </div>

            <div className="col-12 col-md-5 text-md-end">
              <div className="text-uppercase text-muted small fw-semibold mb-1">
                Invoice
              </div>
              <div className="fs-4 fw-bold font-monospace mb-2">
                {invoice.invoice_number}
              </div>
              <div className="small">
                <span className="text-muted">Invoice Date:</span>{' '}
                <strong>{invoice.invoice_date}</strong>
              </div>
              <div className="small">
                <span className="text-muted">Due Date:</span>{' '}
                <strong>{invoice.due_date}</strong>
              </div>
            </div>
          </div>

          <div className="mb-4">
            <div className="text-uppercase text-muted small fw-semibold mb-1">
              Bill To
            </div>
            <div className="fw-semibold">{invoice.customer_name_snapshot}</div>
            {invoice.customer_address_snapshot && (
              <div className="text-muted small" style={{ whiteSpace: 'pre-line' }}>
                {invoice.customer_address_snapshot}
              </div>
            )}
            {invoice.customer_email_snapshot && (
              <div className="text-muted small">{invoice.customer_email_snapshot}</div>
            )}
            {invoice.customer_phone_snapshot && (
              <div className="text-muted small">{invoice.customer_phone_snapshot}</div>
            )}
          </div>

          <div className="table-responsive mb-4">
            <table className="table table-bordered align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th scope="col">Product / Item</th>
                  <th scope="col">Description</th>
                  <th scope="col" className="text-end">
                    Quantity
                  </th>
                  <th scope="col" className="text-end">
                    Unit Price
                  </th>
                  <th scope="col" className="text-end">
                    Line Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {(invoice.items || []).map((item) => (
                  <tr key={item.id}>
                    <td className="fw-medium">{item.product_name}</td>
                    <td>{item.description || <span className="text-muted">-</span>}</td>
                    <td className="text-end font-monospace">{item.quantity}</td>
                    <td className="text-end font-monospace">
                      {invoice.currency} {item.unit_price}
                    </td>
                    <td className="text-end font-monospace">
                      {invoice.currency} {item.line_total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ms-auto" style={{ maxWidth: '320px' }}>
            <div className="d-flex justify-content-between mb-1">
              <span className="text-muted">Subtotal</span>
              <span className="font-monospace">
                {invoice.currency} {invoice.subtotal}
              </span>
            </div>
            <div className="d-flex justify-content-between mb-2">
              <span className="text-muted">
                Tax ({invoice.tax_percentage}%)
              </span>
              <span className="font-monospace">
                {invoice.currency} {invoice.tax_amount}
              </span>
            </div>
            <div className="d-flex justify-content-between border-top pt-2 fw-bold fs-5">
              <span>Grand Total</span>
              <span className="font-monospace">
                {invoice.currency} {invoice.grand_total}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
