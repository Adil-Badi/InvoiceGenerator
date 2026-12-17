import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { BrandLogoIcon } from '../components/Icons'
import { useAuth } from '../context/useAuth'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [errors, setErrors] = useState({})
  const [generalError, setGeneralError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const redirectTo = location.state?.from?.pathname || '/dashboard'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})
    setGeneralError('')
    setSubmitting(true)

    try {
      await login({ email, password, remember })
      navigate(redirectTo, { replace: true })
    } catch (error) {
      const data = error.response?.data
      if (error.response?.status === 422 && data?.errors) {
        setErrors(data.errors)
        setGeneralError(data.message || 'Invalid credentials.')
      } else {
        setGeneralError(
          data?.message || 'Unable to sign in. Please try again.',
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center auth-backdrop py-4 py-sm-5 px-3">
      <div className="app-card w-100 shadow-sm" style={{ maxWidth: '430px' }}>
        <div className="p-4 p-sm-5">
          <div className="text-center mb-4">
            <div className="app-icon-badge mx-auto mb-3" style={{ width: '48px', height: '48px' }}>
              <BrandLogoIcon size={24} />
            </div>
            <h1 className="h4 fw-bold mb-1">Welcome back</h1>
            <p className="text-muted small mb-0">
              Sign in to your Invoice Generator workspace
            </p>
          </div>

          {generalError && (
            <div className="alert alert-danger py-2 small" role="alert">
              {generalError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="email" className="form-label fw-medium small">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
                required
                disabled={submitting}
              />
              {errors.email && (
                <div className="invalid-feedback">{errors.email[0]}</div>
              )}
            </div>

            <div className="mb-3">
              <label htmlFor="password" className="form-label fw-medium small">
                Password
              </label>
              <input
                id="password"
                type="password"
                className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                disabled={submitting}
              />
              {errors.password && (
                <div className="invalid-feedback">{errors.password[0]}</div>
              )}
            </div>

            <div className="form-check mb-4">
              <input
                id="remember"
                type="checkbox"
                className="form-check-input"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                disabled={submitting}
              />
              <label htmlFor="remember" className="form-check-label small text-muted">
                Keep me signed in
              </label>
            </div>

            <button
              type="submit"
              className="btn btn-primary w-100 py-2 fw-medium"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true"
                  />
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <hr className="my-4" />

          <p className="text-center small text-muted mb-0">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-decoration-none fw-medium">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
