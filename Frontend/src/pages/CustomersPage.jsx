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
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Customers</h1>
          <p className="text-muted mb-0">Manage your customer directory.</p>
        </div>
        <Link to="/customers/new" className="btn btn-primary">
          Add Customer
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

      <div className="card shadow-sm">
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary mb-2" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="text-muted mb-0">Loading customers...</p>
            </div>
          ) : customers.length === 0 ? (
            <div className="text-center py-5 px-3">
              <p className="text-muted mb-3">No customers found yet.</p>
              <Link to="/customers/new" className="btn btn-outline-primary btn-sm">
                Add your first customer
              </Link>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Email</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Address</th>
                    <th scope="col" className="text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr key={customer.id}>
                      <td className="fw-medium">{customer.name}</td>
                      <td>{customer.email || <span className="text-muted">-</span>}</td>
                      <td>{customer.phone || <span className="text-muted">-</span>}</td>
                      <td>
                        {customer.address ? (
                          <span className="text-break">{customer.address}</span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="text-end text-nowrap">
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
          )}
        </div>
      </div>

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
