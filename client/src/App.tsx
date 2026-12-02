import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './App.css'

import ProtectedRoute from './components/ProtectedRoute.tsx'

import Home from './pages/PublicPages/Home.tsx'
import About from './pages/PublicPages/About.tsx'
import Login from './pages/PublicPages/Login.tsx'
import Signup from './pages/PublicPages/Signup.tsx'

import Dashboard from './pages/AuthenticatedPages/Dashboard.tsx'
import DiscoverPeople from './pages/AuthenticatedPages/DiscoverPeople.tsx'
import ExchangeRequest from './pages/AuthenticatedPages/ExchangeRequest.tsx'
import MyProfile from './pages/AuthenticatedPages/MyProfile.tsx'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/login/*" element={<Login />} />
        <Route path="/signup/*" element={<Signup />} />

        {/* Private pages: only for logged-in users */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/discover" element={<DiscoverPeople />} />
          <Route path="/requests" element={<ExchangeRequest />} />
          <Route path="/profile" element={<MyProfile />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App