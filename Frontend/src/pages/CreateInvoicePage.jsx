import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getCustomers } from '../api/customers'
import { createInvoice } from '../api/invoices'
import { getInvoiceSettingsWithNextNumber } from '../api/invoiceSettings'
import { getProducts } from '../api/products'

function todayIsoDate() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

function roundMoney(value) {
  if (!Number.isFinite(value) || value < 0) return 0
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function formatMoney(value) {
  return roundMoney(Number(value) || 0).toFixed(2)
}

function createEmptyItem(isCustom = false) {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    isCustom,
    product_id: '',
    product_name: '',
    description: '',
    quantity: '1',
    unit_price: '0.00',
  }
}

export function CreateInvoicePage() {
  const [customers, setCustomers] = useState([])
  const [products, setProducts] = useState([])
  const [currency, setCurrency] = useState('USD')
  const [taxPercentage, setTaxPercentage] = useState(0)
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState('')

  const [customerId, setCustomerId] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(todayIsoDate)
  const [dueDate, setDueDate] = useState(todayIsoDate)
  const [items, setItems] = useState(() => [createEmptyItem(false)])

  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState({})
  const [generalError, setGeneralError] = useState('')
  const [createdInvoice, setCreatedInvoice] = useState(null)

  useEffect(() => {
    let active = true

    Promise.all([
      getCustomers(),
      getProducts(),
      getInvoiceSettingsWithNextNumber(),
    ])
      .then(([customerList, productList, settingsPayload]) => {
        if (!active) return
        setCustomers(customerList)
        setProducts(productList)
        setCurrency(settingsPayload.settings?.currency || 'USD')
        setTaxPercentage(Number(settingsPayload.settings?.default_tax_percentage ?? 0))
        setNextInvoiceNumber(settingsPayload.nextInvoiceNumber || 'INV-0001')
      })
      .catch(() => {
        if (active) {
          setGeneralError('Failed to load customers, products, or invoice settings.')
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
  }, [reloadKey])

  const selectedCustomer = useMemo(
    () => customers.find((c) => String(c.id) === String(customerId)) || null,
    [customers, customerId],
  )

  const calculations = useMemo(() => {
    const lineTotals = items.map((item) => {
      const qty = parseFloat(item.quantity)
      const price = parseFloat(item.unit_price)
      if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
        return 0
      }
      return roundMoney(qty * price)
    })

    const subtotal = roundMoney(lineTotals.reduce((sum, val) => sum + val, 0))
    const taxAmount = roundMoney((subtotal * taxPercentage) / 100)
    const grandTotal = roundMoney(subtotal + taxAmount)

    return { lineTotals, subtotal, taxAmount, grandTotal }
  }, [items, taxPercentage])

  const handleProductSelect = (index, selectedProductId) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item

        if (!selectedProductId) {
          return {
            ...item,
            product_id: '',
            product_name: '',
            description: '',
            unit_price: '0.00',
          }
        }

        const product = products.find((p) => String(p.id) === String(selectedProductId))
        if (!product) return item

        return {
          ...item,
          isCustom: false,
          product_id: String(product.id),
          product_name: product.name,
          description: product.description || '',
          unit_price: formatMoney(product.price),
        }
      }),
    )
  }

  const handleItemFieldChange = (index, field, value) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    )
  }

  const handleAddItem = (isCustom) => {
    setItems((prev) => [...prev, createEmptyItem(isCustom)])
  }

  const handleRemoveItem = (index) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev))
  }

  const handleCreateAnother = () => {
    setCreatedInvoice(null)
    setCustomerId('')
    setInvoiceDate(todayIsoDate())
    setDueDate(todayIsoDate())
    setItems([createEmptyItem(false)])
    setErrors({})
    setGeneralError('')
    setLoading(true)
    setReloadKey((k) => k + 1)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})
    setGeneralError('')

    const clientErrors = {}
    if (!customerId) {
      clientErrors.customer_id = ['Please select a customer.']
    }
    if (!invoiceDate) {
      clientErrors.invoice_date = ['Invoice date is required.']
    }
    if (!dueDate) {
      clientErrors.due_date = ['Due date is required.']
    } else if (invoiceDate && dueDate < invoiceDate) {
      clientErrors.due_date = ['Due date must be on or after the invoice date.']
    }

    if (items.length === 0) {
      clientErrors.items = ['Please add at least one invoice item.']
    } else {
      items.forEach((item, index) => {
        if (!item.isCustom && !item.product_id) {
          clientErrors[`items.${index}.product_id`] = ['Please select a product or switch to a custom item.']
        }
        if (item.isCustom && !item.product_name.trim()) {
          clientErrors[`items.${index}.product_name`] = ['Item name is required.']
        }
        const qty = item.quantity.trim()
        if (!qty || !/^\d+(\.\d{1,2})?$/.test(qty) || Number(qty) <= 0) {
          clientErrors[`items.${index}.quantity`] = ['Enter a quantity greater than 0.']
        }
        const price = item.unit_price.trim()
        if (!price || !/^\d+(\.\d{1,2})?$/.test(price)) {
          clientErrors[`items.${index}.unit_price`] = ['Enter a valid unit price.']
        }
      })
    }

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors)
      return
    }

    setSubmitting(true)

    const payload = {
      customer_id: Number(customerId),
      invoice_date: invoiceDate,
      due_date: dueDate,
      items: items.map((item) => ({
        product_id: item.isCustom || !item.product_id ? null : Number(item.product_id),
        product_name: item.product_name.trim(),
        description: item.description.trim() || null,
        quantity: item.quantity.trim(),
        unit_price: item.unit_price.trim(),
      })),
    }

    try {
      const result = await createInvoice(payload)
      setCreatedInvoice(result.invoice)
    } catch (error) {
      const data = error.response?.data
      if (error.response?.status === 422 && data?.errors) {
        setErrors(data.errors)
        setGeneralError(data.message || 'Please check the invoice fields.')
      } else {
        setGeneralError(
          data?.message || 'Unable to generate invoice. Please try again.',
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary mb-2" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="text-muted mb-0">Loading invoice builder...</p>
      </div>
    )
  }

  if (createdInvoice) {
    return (
      <div style={{ maxWidth: '820px' }}>
        <div className="alert alert-success d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <strong>Invoice {createdInvoice.invoice_number}</strong> generated successfully.
          </div>
          <button
            type="button"
            className="btn btn-success btn-sm"
            onClick={handleCreateAnother}
          >
            Create Another Invoice
          </button>
        </div>

        <div className="card shadow-sm">
          <div className="card-body p-4">
            <div className="d-flex justify-content-between flex-wrap gap-3 mb-4">
              <div>
                <h1 className="h4 fw-bold mb-1">{createdInvoice.invoice_number}</h1>
                <p className="text-muted small mb-0">
                  Invoice Date: {createdInvoice.invoice_date} | Due Date: {createdInvoice.due_date}
                </p>
              </div>
              <div className="text-md-end">
                <div className="fw-semibold">{createdInvoice.customer_name_snapshot}</div>
                {createdInvoice.customer_email_snapshot && (
                  <div className="small text-muted">{createdInvoice.customer_email_snapshot}</div>
                )}
                {createdInvoice.customer_phone_snapshot && (
                  <div className="small text-muted">{createdInvoice.customer_phone_snapshot}</div>
                )}
                {createdInvoice.customer_address_snapshot && (
                  <div className="small text-muted">{createdInvoice.customer_address_snapshot}</div>
                )}
              </div>
            </div>

            <div className="table-responsive mb-3">
              <table className="table table-bordered align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Item</th>
                    <th>Description</th>
                    <th className="text-end">Qty</th>
                    <th className="text-end">Unit Price</th>
                    <th className="text-end">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(createdInvoice.items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="fw-medium">{item.product_name}</td>
                      <td>{item.description || '-'}</td>
                      <td className="text-end font-monospace">{item.quantity}</td>
                      <td className="text-end font-monospace">
                        {createdInvoice.currency} {item.unit_price}
                      </td>
                      <td className="text-end font-monospace">
                        {createdInvoice.currency} {item.line_total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ms-auto" style={{ maxWidth: '300px' }}>
              <div className="d-flex justify-content-between mb-1">
                <span className="text-muted">Subtotal</span>
                <span className="font-monospace">
                  {createdInvoice.currency} {createdInvoice.subtotal}
                </span>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted">
                  Tax ({createdInvoice.tax_percentage}%)
                </span>
                <span className="font-monospace">
                  {createdInvoice.currency} {createdInvoice.tax_amount}
                </span>
              </div>
              <div className="d-flex justify-content-between border-top pt-2 fw-bold fs-5">
                <span>Grand Total</span>
                <span className="font-monospace">
                  {createdInvoice.currency} {createdInvoice.grand_total}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Create Invoice</h1>
          <p className="text-muted mb-0">
            Select a customer, add products or custom items, and generate an invoice.
          </p>
        </div>
      </div>

      {generalError && (
        <div className="alert alert-danger py-2 small" role="alert">
          {generalError}
        </div>
      )}

      {customers.length === 0 && (
        <div className="alert alert-warning" role="alert">
          You have no customers yet.{' '}
          <Link to="/customers/new" className="alert-link">
            Add a customer
          </Link>{' '}
          before creating an invoice.
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="row g-4 mb-4">
          <div className="col-12 col-lg-7">
            <div className="card shadow-sm h-100">
              <div className="card-body">
                <h2 className="h5 mb-3">Customer Selection</h2>

                <div className="mb-3">
                  <label htmlFor="invoice-customer" className="form-label">
                    Customer <span className="text-danger">*</span>
                  </label>
                  <select
                    id="invoice-customer"
                    className={`form-select ${errors.customer_id ? 'is-invalid' : ''}`}
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    disabled={submitting || customers.length === 0}
                  >
                    <option value="">-- Select Customer --</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                  {errors.customer_id && (
                    <div className="invalid-feedback">{errors.customer_id[0]}</div>
                  )}
                </div>

                {selectedCustomer && (
                  <div className="border rounded p-3 bg-light small">
                    <div className="fw-semibold mb-1">{selectedCustomer.name}</div>
                    <div>
                      <span className="text-muted">Email:</span>{' '}
                      {selectedCustomer.email || '-'}
                    </div>
                    <div>
                      <span className="text-muted">Phone:</span>{' '}
                      {selectedCustomer.phone || '-'}
                    </div>
                    <div>
                      <span className="text-muted">Address:</span>{' '}
                      {selectedCustomer.address || '-'}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-5">
            <div className="card shadow-sm h-100">
              <div className="card-body">
                <h2 className="h5 mb-3">Invoice Information</h2>

                <div className="mb-3">
                  <label htmlFor="invoice-number-preview" className="form-label">
                    Invoice Number
                  </label>
                  <input
                    id="invoice-number-preview"
                    type="text"
                    className="form-control bg-light"
                    value={nextInvoiceNumber}
                    readOnly
                  />
                  <div className="form-text">
                    Auto-generated securely when the invoice is saved.
                  </div>
                </div>

                <div className="row g-3">
                  <div className="col-12 col-sm-6">
                    <label htmlFor="invoice-date" className="form-label">
                      Invoice Date <span className="text-danger">*</span>
                    </label>
                    <input
                      id="invoice-date"
                      type="date"
                      className={`form-control ${errors.invoice_date ? 'is-invalid' : ''}`}
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      disabled={submitting}
                    />
                    {errors.invoice_date && (
                      <div className="invalid-feedback">{errors.invoice_date[0]}</div>
                    )}
                  </div>

                  <div className="col-12 col-sm-6">
                    <label htmlFor="due-date" className="form-label">
                      Due Date <span className="text-danger">*</span>
                    </label>
                    <input
                      id="due-date"
                      type="date"
                      className={`form-control ${errors.due_date ? 'is-invalid' : ''}`}
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      disabled={submitting}
                    />
                    {errors.due_date && (
                      <div className="invalid-feedback">{errors.due_date[0]}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h2 className="h5 mb-0">Invoice Items</h2>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => handleAddItem(false)}
                  disabled={submitting}
                >
                  + Add Product Item
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => handleAddItem(true)}
                  disabled={submitting}
                >
                  + Add Custom Item
                </button>
              </div>
            </div>

            {errors.items && (
              <div className="alert alert-danger py-2 small">{errors.items[0]}</div>
            )}

            <div className="d-flex flex-column gap-3">
              {items.map((item, index) => (
                <div key={item.key} className="border rounded p-3 bg-light">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="badge bg-secondary">
                      {item.isCustom ? `Item #${index + 1} (Custom)` : `Item #${index + 1} (Product)`}
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      onClick={() => handleRemoveItem(index)}
                      disabled={submitting || items.length === 1}
                    >
                      Remove
                    </button>
                  </div>

                  <div className="row g-3 align-items-start">
                    {!item.isCustom ? (
                      <div className="col-12 col-md-4">
                        <label className="form-label small">
                          Select Product <span className="text-danger">*</span>
                        </label>
                        <select
                          className={`form-select ${errors[`items.${index}.product_id`] ? 'is-invalid' : ''}`}
                          value={item.product_id}
                          onChange={(e) => handleProductSelect(index, e.target.value)}
                          disabled={submitting}
                        >
                          <option value="">-- Choose Product --</option>
                          {products.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.name} ({currency} {formatMoney(product.price)})
                            </option>
                          ))}
                        </select>
                        {errors[`items.${index}.product_id`] && (
                          <div className="invalid-feedback">
                            {errors[`items.${index}.product_id`][0]}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="col-12 col-md-4">
                        <label className="form-label small">
                          Custom Item Name <span className="text-danger">*</span>
                        </label>
                        <input
                          type="text"
                          className={`form-control ${errors[`items.${index}.product_name`] ? 'is-invalid' : ''}`}
                          value={item.product_name}
                          onChange={(e) =>
                            handleItemFieldChange(index, 'product_name', e.target.value)
                          }
                          placeholder="e.g., Consultation Fee"
                          disabled={submitting}
                        />
                        {errors[`items.${index}.product_name`] && (
                          <div className="invalid-feedback">
                            {errors[`items.${index}.product_name`][0]}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="col-12 col-md-3">
                      <label className="form-label small">Description</label>
                      <input
                        type="text"
                        className="form-control"
                        value={item.description}
                        onChange={(e) =>
                          handleItemFieldChange(index, 'description', e.target.value)
                        }
                        placeholder="Optional description"
                        disabled={submitting}
                      />
                    </div>

                    <div className="col-6 col-md-2">
                      <label className="form-label small">
                        Quantity <span className="text-danger">*</span>
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        className={`form-control ${errors[`items.${index}.quantity`] ? 'is-invalid' : ''}`}
                        value={item.quantity}
                        onChange={(e) =>
                          handleItemFieldChange(index, 'quantity', e.target.value)
                        }
                        disabled={submitting}
                      />
                      {errors[`items.${index}.quantity`] && (
                        <div className="invalid-feedback">
                          {errors[`items.${index}.quantity`][0]}
                        </div>
                      )}
                    </div>

                    <div className="col-6 col-md-2">
                      <label className="form-label small">
                        Unit Price <span className="text-danger">*</span>
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className={`form-control ${errors[`items.${index}.unit_price`] ? 'is-invalid' : ''}`}
                        value={item.unit_price}
                        onChange={(e) =>
                          handleItemFieldChange(index, 'unit_price', e.target.value)
                        }
                        disabled={submitting}
                      />
                      {errors[`items.${index}.unit_price`] && (
                        <div className="invalid-feedback">
                          {errors[`items.${index}.unit_price`][0]}
                        </div>
                      )}
                    </div>

                    <div className="col-12 col-md-1 text-md-end">
                      <label className="form-label small d-block">Total</label>
                      <div className="fw-semibold font-monospace pt-md-2">
                        {formatMoney(calculations.lineTotals[index])}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card shadow-sm">
          <div className="card-body d-flex flex-wrap justify-content-between align-items-end gap-4">
            <div className="text-muted small">
              Tax rate ({taxPercentage.toFixed(2)}%) and currency ({currency}) are applied from{' '}
              <Link to="/invoice-settings">Invoice Settings</Link>.
            </div>

            <div className="ms-auto" style={{ minWidth: '280px' }}>
              <div className="d-flex justify-content-between mb-1">
                <span className="text-muted">Subtotal</span>
                <span className="font-monospace">
                  {currency} {formatMoney(calculations.subtotal)}
                </span>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted">
                  Tax ({taxPercentage.toFixed(2)}%)
                </span>
                <span className="font-monospace">
                  {currency} {formatMoney(calculations.taxAmount)}
                </span>
              </div>
              <div className="d-flex justify-content-between border-top pt-2 mb-3 fw-bold fs-5">
                <span>Grand Total</span>
                <span className="font-monospace">
                  {currency} {formatMoney(calculations.grandTotal)}
                </span>
              </div>

              <button
                type="submit"
                className="btn btn-primary w-100"
                disabled={submitting || customers.length === 0}
              >
                {submitting ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                      aria-hidden="true"
                    />
                    Generating Invoice...
                  </>
                ) : (
                  'Generate Invoice'
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
