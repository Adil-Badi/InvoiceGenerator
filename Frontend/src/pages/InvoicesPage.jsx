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
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Invoices</h1>
          <p className="text-muted mb-0">View and download your generated invoices.</p>
        </div>
        <Link to="/invoices/new" className="btn btn-primary w-100 w-sm-auto">
          + Create Invoice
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

      {loading ? (
        <div className="app-card text-center py-5">
          <div className="spinner-border text-primary mb-2" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="text-muted mb-0">Loading invoices...</p>
        </div>
      ) : invoices.length === 0 ? (
        <div className="app-card text-center py-5 px-3">
          <p className="text-muted mb-3">No invoices generated yet.</p>
          <Link to="/invoices/new" className="btn btn-outline-primary btn-sm">
            Create your first invoice
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile Card View */}
          <div className="d-md-none d-flex flex-column gap-3">
            {invoices.map((invoice) => (
              <div className="app-card p-3" key={invoice.id}>
                <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                  <div className="fw-bold font-monospace">
                    {invoice.invoice_number}
                  </div>
                  <div className="fw-bold font-monospace tabular-nums text-primary">
                    {invoice.currency} {invoice.grand_total}
                  </div>
                </div>
                <div className="small fw-medium mb-1">
                  {invoice.customer_name_snapshot}
                </div>
                <div className="small text-muted mb-3">
                  Issued: {invoice.invoice_date}
                </div>
                <div className="d-flex gap-2">
                  <Link
                    to={`/invoices/${invoice.id}`}
                    className="btn btn-outline-primary btn-sm flex-fill"
                  >
                    View Invoice
                  </Link>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm flex-fill"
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
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="app-card d-none d-md-block overflow-hidden">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th scope="col" className="ps-4">Invoice Number</th>
                    <th scope="col">Customer Name</th>
                    <th scope="col">Invoice Date</th>
                    <th scope="col" className="text-end">
                      Total Amount
                    </th>
                    <th scope="col" className="text-end pe-4">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="fw-semibold font-monospace ps-4">
                        {invoice.invoice_number}
                      </td>
                      <td>{invoice.customer_name_snapshot}</td>
                      <td>{invoice.invoice_date}</td>
                      <td className="text-end font-monospace tabular-nums fw-medium">
                        {invoice.currency} {invoice.grand_total}
                      </td>
                      <td className="text-end text-nowrap pe-4">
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
          </div>
        </>
      )}
    </div>
  )
}
