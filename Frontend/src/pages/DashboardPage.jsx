import { Link } from 'react-router-dom'
import {
  CreateInvoiceIcon,
  CustomersIcon,
  InvoicesIcon,
  ProductsIcon,
  SettingsIcon,
} from '../components/Icons'
import { useAuth } from '../context/useAuth'

const MODULES = [
  {
    title: 'Create Invoice',
    description: 'Generate a new invoice with customers, catalog items, and custom lines.',
    to: '/invoices/new',
    cta: 'Create Invoice',
    Icon: CreateInvoiceIcon,
    primary: true,
  },
  {
    title: 'Saved Invoices',
    description: 'View previously generated invoices, details, and download A4 PDFs.',
    to: '/invoices',
    cta: 'View Invoices',
    Icon: InvoicesIcon,
  },
  {
    title: 'Customers',
    description: 'Add, view, edit, and manage your customer directory.',
    to: '/customers',
    cta: 'Manage Customers',
    Icon: CustomersIcon,
  },
  {
    title: 'Products',
    description: 'Manage your product and service catalog with unit pricing.',
    to: '/products',
    cta: 'Manage Products',
    Icon: ProductsIcon,
  },
  {
    title: 'Invoice Settings',
    description: 'Configure your business profile, logo, currency, prefix, and default tax.',
    to: '/invoice-settings',
    cta: 'Configure Settings',
    Icon: SettingsIcon,
  },
]

export function DashboardPage() {
  const { user } = useAuth()

  return (
    <div>
      <div className="app-card p-4 mb-4">
        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
          <div>
            <h1 className="h3 fw-bold mb-1">Dashboard</h1>
            <p className="text-muted mb-0">
              Welcome back, <strong className="text-dark">{user?.name}</strong>. Select a module below to get started.
            </p>
          </div>
          <Link to="/invoices/new" className="btn btn-primary">
            + Create Invoice
          </Link>
        </div>
      </div>

      <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-3 g-3 g-md-4">
        {MODULES.map(({ title, description, to, cta, Icon, primary }) => (
          <div className="col" key={to}>
            <div className="app-card app-card-hover h-100 p-4 d-flex flex-column">
              <div className="d-flex align-items-center gap-3 mb-3">
                <div className="app-icon-badge">
                  <Icon size={20} />
                </div>
                <h2 className="h5 fw-semibold mb-0">{title}</h2>
              </div>
              <p className="text-muted small flex-grow-1 mb-3">{description}</p>
              <div>
                <Link
                  to={to}
                  className={`btn btn-sm w-100 w-sm-auto ${
                    primary ? 'btn-primary' : 'btn-outline-primary'
                  }`}
                >
                  {cta}
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
