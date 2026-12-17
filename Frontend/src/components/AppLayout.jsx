import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import {
  BrandLogoIcon,
  CreateInvoiceIcon,
  CustomersIcon,
  DashboardIcon,
  InvoicesIcon,
  MenuIcon,
  ProductsIcon,
  SettingsIcon,
} from './Icons'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { to: '/customers', label: 'Customers', Icon: CustomersIcon },
  { to: '/products', label: 'Products', Icon: ProductsIcon },
  { to: '/invoice-settings', label: 'Invoice Settings', Icon: SettingsIcon },
  { to: '/invoices/new', label: 'Create Invoice', Icon: CreateInvoiceIcon },
  { to: '/invoices', label: 'Invoices', Icon: InvoicesIcon, end: true },
]

function SidebarNav({ onNavigate }) {
  return (
    <ul className="nav flex-column gap-1">
      {NAV_ITEMS.map(({ to, label, Icon, end }) => (
        <li className="nav-item" key={to}>
          <NavLink
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `app-nav-link ${isActive ? 'active' : ''}`
            }
          >
            <Icon />
            <span>{label}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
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
    <div className="min-vh-100 d-flex flex-column">
      <header className="navbar navbar-dark app-topbar sticky-top px-3 px-md-4">
        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            className="btn btn-outline-light btn-sm d-md-none border-0 p-1"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
          >
            <MenuIcon />
          </button>

          <Link
            to="/dashboard"
            className="navbar-brand d-flex align-items-center gap-2 fw-semibold mb-0 me-0"
          >
            <span className="text-primary bg-white rounded-2 p-1 d-inline-flex">
              <BrandLogoIcon size={18} />
            </span>
            <span className="fs-6">Invoice Generator</span>
          </Link>
        </div>

        <div className="d-flex align-items-center gap-3 ms-auto">
          <div className="d-none d-sm-flex align-items-center gap-2 text-light small">
            <span
              className="rounded-circle bg-primary text-white d-inline-flex align-items-center justify-content-center fw-semibold"
              style={{ width: '28px', height: '28px', fontSize: '0.75rem' }}
            >
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </span>
            <span className="opacity-75">{user?.name}</span>
          </div>

          <button
            type="button"
            className="btn btn-outline-light btn-sm px-3"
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
                <span className="d-none d-sm-inline">Logging out...</span>
              </>
            ) : (
              'Logout'
            )}
          </button>
        </div>
      </header>

      <div className="d-flex flex-grow-1">
        {/* Desktop Sidebar */}
        <aside className="app-sidebar d-none d-md-flex flex-column p-3">
          <p className="text-uppercase text-muted small fw-semibold mb-2 px-2" style={{ fontSize: '0.7rem', letterSpacing: '0.06em' }}>
            Menu
          </p>
          <SidebarNav />
        </aside>

        {/* Mobile Offcanvas Drawer */}
        {mobileMenuOpen && (
          <>
            <div
              className="offcanvas-backdrop fade show d-md-none"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div
              className="offcanvas offcanvas-start show d-md-none"
              tabIndex="-1"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation Menu"
              style={{ maxWidth: '280px' }}
            >
              <div className="offcanvas-header border-bottom">
                <div className="d-flex align-items-center gap-2 fw-semibold">
                  <span className="app-icon-badge" style={{ width: '32px', height: '32px' }}>
                    <BrandLogoIcon size={17} />
                  </span>
                  <span>Invoice Generator</span>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileMenuOpen(false)}
                />
              </div>
              <div className="offcanvas-body d-flex flex-column justify-content-between p-3">
                <div>
                  <p className="text-uppercase text-muted small fw-semibold mb-2 px-2" style={{ fontSize: '0.7rem', letterSpacing: '0.06em' }}>
                    Menu
                  </p>
                  <SidebarNav onNavigate={() => setMobileMenuOpen(false)} />
                </div>

                <div className="border-top pt-3 mt-4 px-2">
                  <div className="small text-muted">Signed in as</div>
                  <div className="fw-semibold text-truncate">{user?.name}</div>
                  <div className="small text-muted text-truncate">{user?.email}</div>
                </div>
              </div>
            </div>
          </>
        )}

        <main className="flex-grow-1 p-3 p-sm-4" style={{ minWidth: 0 }}>
          <div className="container-xl px-0">
            {errorMessage && (
              <div className="alert alert-danger" role="alert">
                {errorMessage}
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
