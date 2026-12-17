import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createProduct, getProduct, updateProduct } from '../api/products'

export function ProductFormPage() {
  const { id } = useParams()
  const isEditing = Boolean(id)
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [loading, setLoading] = useState(isEditing)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState({})
  const [generalError, setGeneralError] = useState('')

  useEffect(() => {
    if (!isEditing) {
      return
    }

    let active = true

    getProduct(id)
      .then((product) => {
        if (active) {
          setName(product.name || '')
          setDescription(product.description || '')
          setPrice(product.price !== undefined && product.price !== null ? String(product.price) : '')
        }
      })
      .catch((error) => {
        if (active) {
          const message =
            error.response?.status === 403
              ? 'You do not have permission to edit this product.'
              : error.response?.status === 404
                ? 'Product not found.'
                : 'Failed to load product details.'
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

    const clientErrors = {}
    if (!name.trim()) {
      clientErrors.name = ['The name field is required.']
    }

    const trimmedPrice = price.trim()
    if (!trimmedPrice) {
      clientErrors.price = ['The price field is required.']
    } else if (!/^\d+(\.\d{1,2})?$/.test(trimmedPrice)) {
      clientErrors.price = ['Enter a valid non-negative price with up to 2 decimal places.']
    }

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors)
      return
    }

    setSubmitting(true)

    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      price: trimmedPrice,
    }

    try {
      const result = isEditing
        ? await updateProduct(id, payload)
        : await createProduct(payload)

      navigate('/products', {
        replace: true,
        state: {
          successMessage:
            result.message ||
            (isEditing
              ? 'Product updated successfully.'
              : 'Product created successfully.'),
        },
      })
    } catch (error) {
      const data = error.response?.data
      if (error.response?.status === 422 && data?.errors) {
        setErrors(data.errors)
        setGeneralError(data.message || 'Please fix the highlighted fields.')
      } else {
        setGeneralError(
          data?.message || 'Unable to save product. Please try again.',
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
            {isEditing ? 'Edit Product' : 'Add Product'}
          </h1>
          <p className="text-muted mb-0">
            {isEditing
              ? 'Update product details and price.'
              : 'Add a new product or service to your catalog.'}
          </p>
        </div>
        <Link to="/products" className="btn btn-outline-secondary btn-sm">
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
              <p className="text-muted mb-0">Loading product...</p>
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
                  <label htmlFor="product-name" className="form-label">
                    Product Name <span className="text-danger">*</span>
                  </label>
                  <input
                    id="product-name"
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
                  <label htmlFor="product-description" className="form-label">
                    Description
                  </label>
                  <textarea
                    id="product-description"
                    rows="3"
                    className={`form-control ${errors.description ? 'is-invalid' : ''}`}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={submitting}
                  />
                  {errors.description && (
                    <div className="invalid-feedback">{errors.description[0]}</div>
                  )}
                </div>

                <div className="mb-4">
                  <label htmlFor="product-price" className="form-label">
                    Price <span className="text-danger">*</span>
                  </label>
                  <input
                    id="product-price"
                    type="number"
                    step="0.01"
                    min="0"
                    className={`form-control ${errors.price ? 'is-invalid' : ''}`}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                    disabled={submitting}
                  />
                  {errors.price && (
                    <div className="invalid-feedback">{errors.price[0]}</div>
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
                      'Update Product'
                    ) : (
                      'Save Product'
                    )}
                  </button>
                  <Link to="/products" className="btn btn-outline-secondary">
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
