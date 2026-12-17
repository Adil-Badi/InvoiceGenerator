import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export function DashboardPage() {
  const { user } = useAuth()

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Dashboard</h1>
          <p className="text-muted mb-0">
            Welcome back, <strong>{user?.name}</strong>.
          </p>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-12 col-md-6 col-lg-4">
          <div className="card shadow-sm h-100">
            <div className="card-body d-flex flex-column">
              <h2 className="h5 card-title mb-2">Customers</h2>
              <p className="text-muted small flex-grow-1">
                Add, view, edit, and manage your customer records.
              </p>
              <div>
                <Link to="/customers" className="btn btn-primary btn-sm">
                  Manage Customers
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-6 col-lg-4">
          <div className="card shadow-sm h-100">
            <div className="card-body d-flex flex-column">
              <h2 className="h5 card-title mb-2">Products</h2>
              <p className="text-muted small flex-grow-1">
                Add, view, edit, and manage your product catalog and prices.
              </p>
              <div>
                <Link to="/products" className="btn btn-primary btn-sm">
                  Manage Products
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-6 col-lg-4">
          <div className="card shadow-sm h-100">
            <div className="card-body d-flex flex-column">
              <h2 className="h5 card-title mb-2">Invoice Settings</h2>
              <p className="text-muted small flex-grow-1">
                Configure your business profile, logo, currency, and numbering.
              </p>
              <div>
                <Link to="/invoice-settings" className="btn btn-primary btn-sm">
                  Configure Settings
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-6 col-lg-4">
          <div className="card shadow-sm h-100">
            <div className="card-body d-flex flex-column">
              <h2 className="h5 card-title mb-2">Create Invoice</h2>
              <p className="text-muted small flex-grow-1">
                Generate a new invoice with customers, products, and custom items.
              </p>
              <div>
                <Link to="/invoices/new" className="btn btn-primary btn-sm">
                  Create Invoice
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-6 col-lg-4">
          <div className="card shadow-sm h-100">
            <div className="card-body d-flex flex-column">
              <h2 className="h5 card-title mb-2">Saved Invoices</h2>
              <p className="text-muted small flex-grow-1">
                Browse previously generated invoices and view full invoice details.
              </p>
              <div>
                <Link to="/invoices" className="btn btn-primary btn-sm">
                  View Invoices
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
