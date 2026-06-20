import { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useStore } from '../store/useStore'

interface LayoutProps {
  children: ReactNode
}

const menuItems = [
  { path: '/', label: '仪表盘', icon: '📊' },
  { path: '/orders', label: '订单管理', icon: '📋' },
  { path: '/drivers', label: '司机管理', icon: '🚗' },
  { path: '/flights', label: '航班管理', icon: '✈️' },
  { path: '/billing', label: '账单管理', icon: '💰' }
]

export default function Layout({ children }: LayoutProps) {
  const location = useLocation()
  const error = useStore((state) => state.error)
  const setError = useStore((state) => state.setError)

  return (
    <div className="flex h-screen bg-gray-50">
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-6 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
            <span className="text-2xl">🚕</span>
            机场接送派单
          </h1>
          <p className="text-sm text-gray-500 mt-1">Airport Transfer System</p>
        </div>

        <nav className="flex-1 p-4">
          <ul className="space-y-2">
            {menuItems.map((item) => {
              const isActive = location.pathname === item.path || 
                (item.path !== '/' && location.pathname.startsWith(item.path))
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                      isActive
                        ? 'bg-primary-50 text-primary-700 font-medium'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span className="text-lg">{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="p-4 border-t border-gray-200">
          <div className="text-xs text-gray-400">
            <p>版本 1.0.0</p>
            <p>© 2024 Airport Transfer</p>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-gray-800">
              {menuItems.find(m => location.pathname === m.path || 
                (m.path !== '/' && location.pathname.startsWith(m.path)))?.label || '仪表盘'}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm text-gray-500">
              管理员
            </div>
          </div>
        </header>

        {error && (
          <div className="bg-red-50 border-b border-red-200 px-6 py-3 flex items-center justify-between">
            <p className="text-sm text-red-700">{error}</p>
            <button
              onClick={() => setError(null)}
              className="text-red-500 hover:text-red-700"
            >
              ✕
            </button>
          </div>
        )}

        <div className="flex-1 overflow-auto p-6">
          {children}
        </div>
      </main>
    </div>
  )
}
