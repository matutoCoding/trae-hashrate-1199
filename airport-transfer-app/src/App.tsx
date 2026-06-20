import { useEffect, useState } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Orders from './pages/Orders'
import Drivers from './pages/Drivers'
import Flights from './pages/Flights'
import Billing from './pages/Billing'
import CreateOrder from './pages/CreateOrder'
import OrderDetail from './pages/OrderDetail'
import { useStore } from './store/useStore'

function AppContent() {
  const loadAllData = useStore((state) => state.loadAllData)
  const [initialized, setInitialized] = useState(false)
  const location = useLocation()

  useEffect(() => {
    const init = async () => {
      await loadAllData()
      setInitialized(true)
    }
    init()
  }, [loadAllData])

  useEffect(() => {
    const interval = setInterval(() => {
      loadAllData()
    }, 30000)
    return () => clearInterval(interval)
  }, [loadAllData])

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">正在加载数据...</p>
        </div>
      </div>
    )
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/new" element={<CreateOrder />} />
        <Route path="/orders/:id" element={<OrderDetail />} />
        <Route path="/drivers" element={<Drivers />} />
        <Route path="/flights" element={<Flights />} />
        <Route path="/billing" element={<Billing />} />
      </Routes>
    </Layout>
  )
}

export default function App() {
  return <AppContent />
}
