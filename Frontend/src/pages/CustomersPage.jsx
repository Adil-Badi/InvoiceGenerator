import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { deleteCustomer, getCustomers } from '../api/customers'
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal'

export function CustomersPage() {
  const location = useLocation()
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState(
    location.state?.successMessage || '',
  )
  const [customerToDelete, setCustomerToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true

    getCustomers()
      .then((list) => {
        if (active) {
          setCustomers(list)
        }
      })
      .catch(() => {
        if (active) {
          setErrorMessage('Failed to load customers. Please refresh and try again.')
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

  const handleConfirmDelete = async () => {
    if (!customerToDelete) return

    setDeleting(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const result = await deleteCustomer(customerToDelete.id)
      setCustomers((prev) => prev.filter((item) => item.id !== customerToDelete.id))
      setSuccessMessage(result.message || 'Customer deleted successfully.')
      setCustomerToDelete(null)
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message || 'Unable to delete customer.',
      )
      setCustomerToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Customers</h1>
          <p className="text-muted mb-0">Manage your customer directory.</p>
        </div>
        <Link to="/customers/new" className="btn btn-primary w-100 w-sm-auto">
          + Add Customer
        </Link>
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
          <p className="text-muted mb-0">Loading customers...</p>
        </div>
      ) : customers.length === 0 ? (
        <div className="app-card text-center py-5 px-3">
          <p className="text-muted mb-3">No customers found yet.</p>
          <Link to="/customers/new" className="btn btn-outline-primary btn-sm">
            Add your first customer
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile Card View */}
          <div className="d-md-none d-flex flex-column gap-3">
            {customers.map((customer) => (
              <div className="app-card p-3" key={customer.id}>
                <div className="fw-semibold fs-6 mb-1">{customer.name}</div>
                <div className="small text-muted mb-1">
                  <span className="fw-medium text-dark">Email:</span>{' '}
                  {customer.email || '-'}
                </div>
                <div className="small text-muted mb-1">
                  <span className="fw-medium text-dark">Phone:</span>{' '}
                  {customer.phone || '-'}
                </div>
                <div className="small text-muted mb-3 text-break">
                  <span className="fw-medium text-dark">Address:</span>{' '}
                  {customer.address || '-'}
                </div>
                <div className="d-flex gap-2">
                  <Link
                    to={`/customers/${customer.id}/edit`}
                    className="btn btn-outline-secondary btn-sm flex-fill"
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm flex-fill"
                    onClick={() => setCustomerToDelete(customer)}
                  >
                    Delete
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
                    <th scope="col" className="ps-4">Name</th>
                    <th scope="col">Email</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Address</th>
                    <th scope="col" className="text-end pe-4">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr key={customer.id}>
                      <td className="fw-semibold ps-4">{customer.name}</td>
                      <td>{customer.email || <span className="text-muted">-</span>}</td>
                      <td>{customer.phone || <span className="text-muted">-</span>}</td>
                      <td>
                        {customer.address ? (
                          <span className="text-break">{customer.address}</span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="text-end text-nowrap pe-4">
                        <Link
                          to={`/customers/${customer.id}/edit`}
                          className="btn btn-outline-secondary btn-sm me-2"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => setCustomerToDelete(customer)}
                        >
                          Delete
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

      <ConfirmDeleteModal
        show={Boolean(customerToDelete)}
        title="Delete Customer"
        message={
          customerToDelete
            ? `Are you sure you want to delete "${customerToDelete.name}"?`
            : ''
        }
        deleting={deleting}
        onCancel={() => setCustomerToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
