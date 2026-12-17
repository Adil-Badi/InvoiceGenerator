import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { deleteProduct, getProducts } from '../api/products'
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal'

function formatPrice(value) {
  const numeric = Number(value)
  if (Number.isNaN(numeric)) {
    return value
  }
  return numeric.toFixed(2)
}

export function ProductsPage() {
  const location = useLocation()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState(
    location.state?.successMessage || '',
  )
  const [productToDelete, setProductToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true

    getProducts()
      .then((list) => {
        if (active) {
          setProducts(list)
        }
      })
      .catch(() => {
        if (active) {
          setErrorMessage('Failed to load products. Please refresh and try again.')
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
    if (!productToDelete) return

    setDeleting(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const result = await deleteProduct(productToDelete.id)
      setProducts((prev) => prev.filter((item) => item.id !== productToDelete.id))
      setSuccessMessage(result.message || 'Product deleted successfully.')
      setProductToDelete(null)
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message || 'Unable to delete product.',
      )
      setProductToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Products</h1>
          <p className="text-muted mb-0">Manage your product catalog and pricing.</p>
        </div>
        <Link to="/products/new" className="btn btn-primary">
          Add Product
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
              <p className="text-muted mb-0">Loading products...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-5 px-3">
              <p className="text-muted mb-3">No products found yet.</p>
              <Link to="/products/new" className="btn btn-outline-primary btn-sm">
                Add your first product
              </Link>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Description</th>
                    <th scope="col" className="text-end">
                      Price
                    </th>
                    <th scope="col" className="text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="fw-medium">{product.name}</td>
                      <td>
                        {product.description ? (
                          <span className="text-break">{product.description}</span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="text-end font-monospace">
                        {formatPrice(product.price)}
                      </td>
                      <td className="text-end text-nowrap">
                        <Link
                          to={`/products/${product.id}/edit`}
                          className="btn btn-outline-secondary btn-sm me-2"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => setProductToDelete(product)}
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
        show={Boolean(productToDelete)}
        title="Delete Product"
        message={
          productToDelete
            ? `Are you sure you want to delete "${productToDelete.name}"?`
            : ''
        }
        deleting={deleting}
        onCancel={() => setProductToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
