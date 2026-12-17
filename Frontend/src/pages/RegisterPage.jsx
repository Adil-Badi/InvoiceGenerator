import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BrandLogoIcon } from '../components/Icons'
import { useAuth } from '../context/useAuth'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [errors, setErrors] = useState({})
  const [generalError, setGeneralError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})
    setGeneralError('')

    if (password !== passwordConfirmation) {
      setErrors({
        password: ['The password confirmation does not match.'],
      })
      return
    }

    setSubmitting(true)

    try {
      await register({
        name,
        email,
        password,
        password_confirmation: passwordConfirmation,
      })
      navigate('/dashboard', { replace: true })
    } catch (error) {
      const data = error.response?.data
      if (error.response?.status === 422 && data?.errors) {
        setErrors(data.errors)
        setGeneralError(data.message || 'Please check the form fields.')
      } else {
        setGeneralError(
          data?.message || 'Unable to register. Please try again.',
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center auth-backdrop py-4 py-sm-5 px-3">
      <div className="app-card w-100 shadow-sm" style={{ maxWidth: '450px' }}>
        <div className="p-4 p-sm-5">
          <div className="text-center mb-4">
            <div className="app-icon-badge mx-auto mb-3" style={{ width: '48px', height: '48px' }}>
              <BrandLogoIcon size={24} />
            </div>
            <h1 className="h4 fw-bold mb-1">Create your account</h1>
            <p className="text-muted small mb-0">
              Get started with your private Invoice Generator workspace
            </p>
          </div>

          {generalError && (
            <div className="alert alert-danger py-2 small" role="alert">
              {generalError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="name" className="form-label fw-medium small">
                Full Name
              </label>
              <input
                id="name"
                type="text"
                className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                autoComplete="name"
                required
                disabled={submitting}
              />
              {errors.name && (
                <div className="invalid-feedback">{errors.name[0]}</div>
              )}
            </div>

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
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
                required
                disabled={submitting}
              />
              {errors.password && (
                <div className="invalid-feedback">{errors.password[0]}</div>
              )}
            </div>

            <div className="mb-4">
              <label htmlFor="password_confirmation" className="form-label fw-medium small">
                Confirm Password
              </label>
              <input
                id="password_confirmation"
                type="password"
                className="form-control"
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                required
                disabled={submitting}
              />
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
                  Creating account...
                </>
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <hr className="my-4" />

          <p className="text-center small text-muted mb-0">
            Already have an account?{' '}
            <Link to="/login" className="text-decoration-none fw-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
