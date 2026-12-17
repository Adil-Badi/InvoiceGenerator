import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createCustomer, getCustomer, updateCustomer } from '../api/customers'

export function CustomerFormPage() {
  const { id } = useParams()
  const isEditing = Boolean(id)
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(isEditing)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState({})
  const [generalError, setGeneralError] = useState('')

  useEffect(() => {
    if (!isEditing) {
      return
    }

    let active = true

    getCustomer(id)
      .then((customer) => {
        if (active) {
          setName(customer.name || '')
          setEmail(customer.email || '')
          setPhone(customer.phone || '')
          setAddress(customer.address || '')
        }
      })
      .catch((error) => {
        if (active) {
          const message =
            error.response?.status === 403
              ? 'You do not have permission to edit this customer.'
              : error.response?.status === 404
                ? 'Customer not found.'
                : 'Failed to load customer details.'
          setGeneralError(message)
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
  }, [id, isEditing])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})
    setGeneralError('')

    if (!name.trim()) {
      setErrors({ name: ['The name field is required.'] })
      return
    }

    setSubmitting(true)

    const payload = {
      name: name.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      address: address.trim() || null,
    }

    try {
      const result = isEditing
        ? await updateCustomer(id, payload)
        : await createCustomer(payload)

      navigate('/customers', {
        replace: true,
        state: {
          successMessage:
            result.message ||
            (isEditing
              ? 'Customer updated successfully.'
              : 'Customer created successfully.'),
        },
      })
    } catch (error) {
      const data = error.response?.data
      if (error.response?.status === 422 && data?.errors) {
        setErrors(data.errors)
        setGeneralError(data.message || 'Please fix the highlighted fields.')
      } else {
        setGeneralError(
          data?.message || 'Unable to save customer. Please try again.',
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ maxWidth: '640px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">
            {isEditing ? 'Edit Customer' : 'Add Customer'}
          </h1>
          <p className="text-muted mb-0">
            {isEditing
              ? 'Update customer contact details.'
              : 'Add a new customer to your account.'}
          </p>
        </div>
        <Link to="/customers" className="btn btn-outline-secondary btn-sm">
          Back to List
        </Link>
      </div>

      <div className="app-card">
        <div className="p-3 p-sm-4">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary mb-2" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="text-muted mb-0">Loading customer...</p>
            </div>
          ) : (
            <>
              {generalError && (
                <div className="alert alert-danger py-2 small" role="alert">
                  {generalError}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>
                <div className="mb-3">
                  <label htmlFor="customer-name" className="form-label">
                    Customer Name <span className="text-danger">*</span>
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    disabled={submitting}
                  />
                  {errors.name && (
                    <div className="invalid-feedback">{errors.name[0]}</div>
                  )}
                </div>

                <div className="mb-3">
                  <label htmlFor="customer-email" className="form-label">
                    Email
                  </label>
                  <input
                    id="customer-email"
                    type="email"
                    className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={submitting}
                  />
                  {errors.email && (
                    <div className="invalid-feedback">{errors.email[0]}</div>
                  )}
                </div>

                <div className="mb-3">
                  <label htmlFor="customer-phone" className="form-label">
                    Phone
                  </label>
                  <input
                    id="customer-phone"
                    type="text"
                    className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={submitting}
                  />
                  {errors.phone && (
                    <div className="invalid-feedback">{errors.phone[0]}</div>
                  )}
                </div>

                <div className="mb-4">
                  <label htmlFor="customer-address" className="form-label">
                    Address
                  </label>
                  <textarea
                    id="customer-address"
                    rows="3"
                    className={`form-control ${errors.address ? 'is-invalid' : ''}`}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    disabled={submitting}
                  />
                  {errors.address && (
                    <div className="invalid-feedback">{errors.address[0]}</div>
                  )}
                </div>

                <div className="d-flex flex-column flex-sm-row gap-2">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm me-2"
                          role="status"
                          aria-hidden="true"
                        />
                        Saving...
                      </>
                    ) : isEditing ? (
                      'Update Customer'
                    ) : (
                      'Save Customer'
                    )}
                  </button>
                  <Link to="/customers" className="btn btn-outline-secondary">
                    Cancel
                  </Link>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
