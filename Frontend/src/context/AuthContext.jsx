import { useCallback, useEffect, useState } from 'react'
import api, { ensureCsrfCookie, setUnauthorizedHandler } from '../api/axios'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    try {
      const response = await api.get('/api/user')
      const nextUser = response.data.user ?? null
      setUser(nextUser)
      return nextUser
    } catch {
      setUser(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    setUnauthorizedHandler(() => {
      setUser(null)
    })

    api
      .get('/api/user')
      .then((response) => {
        if (active) {
          setUser(response.data.user ?? null)
        }
      })
      .catch(() => {
        if (active) {
          setUser(null)
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
      setUnauthorizedHandler(null)
    }
  }, [])

  const register = useCallback(async (payload) => {
    await ensureCsrfCookie()
    const response = await api.post('/api/register', payload)
    setUser(response.data.user)
    return response.data
  }, [])

  const login = useCallback(async (credentials) => {
    await ensureCsrfCookie()
    const response = await api.post('/api/login', credentials)
    setUser(response.data.user)
    return response.data
  }, [])

  const logout = useCallback(async () => {
    try {
      await ensureCsrfCookie()
      await api.post('/api/logout')
    } finally {
      setUser(null)
    }
  }, [])

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    register,
    login,
    logout,
    refreshUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
