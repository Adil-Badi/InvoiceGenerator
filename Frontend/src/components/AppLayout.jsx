import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const handleLogout = async () => {
    setErrorMessage('')
    setLoggingOut(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch {
      setErrorMessage('Failed to log out cleanly. Please try again.')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="min-vh-100 d-flex flex-column bg-light">
      <nav className="navbar navbar-expand-lg navbar-dark bg-dark shadow-sm">
        <div className="container-fluid px-3 px-md-4">
          <span className="navbar-brand fw-semibold mb-0">Invoice Generator</span>

          <div className="d-flex align-items-center gap-3 ms-auto">
            <span className="text-light small d-none d-sm-inline">
              Signed in as <strong>{user?.name}</strong>
            </span>
            <button
              type="button"
              className="btn btn-outline-light btn-sm"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-1"
                    role="status"
                    aria-hidden="true"
                  />
                  Logging out...
                </>
              ) : (
                'Logout'
              )}
            </button>
          </div>
        </div>
      </nav>

      <div className="container-fluid flex-grow-1">
        <div className="row min-vh-100">
          <aside className="col-12 col-md-3 col-lg-2 bg-white border-end py-3 px-3">
            <p className="text-uppercase text-muted small fw-semibold mb-2 px-2">
              Navigation
            </p>
            <ul className="nav nav-pills flex-column gap-1">
              <li className="nav-item">
                <NavLink
                  to="/dashboard"
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : 'text-dark'}`
                  }
                >
                  Dashboard
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/customers"
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : 'text-dark'}`
                  }
                >
                  Customers
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/products"
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : 'text-dark'}`
                  }
                >
                  Products
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/invoice-settings"
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : 'text-dark'}`
                  }
                >
                  Invoice Settings
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/invoices/new"
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : 'text-dark'}`
                  }
                >
                  Create Invoice
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/invoices"
                  end
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : 'text-dark'}`
                  }
                >
                  Invoices
                </NavLink>
              </li>
            </ul>
          </aside>

          <main className="col-12 col-md-9 col-lg-10 py-4 px-3 px-md-4">
            {errorMessage && (
              <div className="alert alert-danger" role="alert">
                {errorMessage}
              </div>
            )}
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
