import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { downloadInvoicePdf, getInvoices } from '../api/invoices'

export function InvoicesPage() {
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [downloadingId, setDownloadingId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true

    getInvoices()
      .then((list) => {
        if (active) {
          setInvoices(list)
        }
      })
      .catch(() => {
        if (active) {
          setErrorMessage('Failed to load invoices. Please refresh and try again.')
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

  const handleDownloadPdf = async (invoice) => {
    setErrorMessage('')
    setDownloadingId(invoice.id)
    try {
      await downloadInvoicePdf(invoice.id, invoice.invoice_number)
    } catch {
      setErrorMessage(`Unable to download PDF for ${invoice.invoice_number}.`)
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Invoices</h1>
          <p className="text-muted mb-0">View and download your generated invoices.</p>
        </div>
        <Link to="/invoices/new" className="btn btn-primary">
          Create Invoice
        </Link>
      </div>

      {errorMessage && (
        <div
          className="alert alert-danger alert-dismissible fade show"
          role="alert"
        >
          {errorMessage}
          <button
            type="button"
            className="btn-close"
            aria-label="Close"
            onClick={() => setErrorMessage('')}
          />
        </div>
      )}

      <div className="card shadow-sm">
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary mb-2" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="text-muted mb-0">Loading invoices...</p>
            </div>
          ) : invoices.length === 0 ? (
            <div className="text-center py-5 px-3">
              <p className="text-muted mb-3">No invoices generated yet.</p>
              <Link to="/invoices/new" className="btn btn-outline-primary btn-sm">
                Create your first invoice
              </Link>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th scope="col">Invoice Number</th>
                    <th scope="col">Customer Name</th>
                    <th scope="col">Invoice Date</th>
                    <th scope="col" className="text-end">
                      Total Amount
                    </th>
                    <th scope="col" className="text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="fw-semibold font-monospace">
                        {invoice.invoice_number}
                      </td>
                      <td>{invoice.customer_name_snapshot}</td>
                      <td>{invoice.invoice_date}</td>
                      <td className="text-end font-monospace">
                        {invoice.currency} {invoice.grand_total}
                      </td>
                      <td className="text-end text-nowrap">
                        <Link
                          to={`/invoices/${invoice.id}`}
                          className="btn btn-outline-primary btn-sm me-2"
                        >
                          View Invoice
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm"
                          onClick={() => handleDownloadPdf(invoice)}
                          disabled={downloadingId === invoice.id}
                        >
                          {downloadingId === invoice.id ? (
                            <>
                              <span
                                className="spinner-border spinner-border-sm me-1"
                                role="status"
                                aria-hidden="true"
                              />
                              Downloading...
                            </>
                          ) : (
                            'Download PDF'
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
