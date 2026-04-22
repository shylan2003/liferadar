import { BrowserRouter, Routes, Route } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Health from './pages/Health'
import Finance from './pages/Finance'
import Mood from './pages/Mood'
import Habits from './pages/Habits'
import Plans from './pages/Plans'
import Lifestyle from './pages/Lifestyle'
import Knowledge from './pages/Knowledge'
import Badges from './pages/Badges'
import Settings from './pages/Settings'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* 登录页（没有侧边栏） */}
        <Route path="/login" element={<Login />} />
        
        {/* 主应用（带侧边栏布局） */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/health" element={<Health />} />
          <Route path="/finance" element={<Finance />} />
          <Route path="/mood" element={<Mood />} />
          <Route path="/habits" element={<Habits />} />
          <Route path="/plans" element={<Plans />} />
          <Route path="/lifestyle" element={<Lifestyle />} />
          <Route path="/knowledge" element={<Knowledge />} />
          <Route path="/badges" element={<Badges />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App