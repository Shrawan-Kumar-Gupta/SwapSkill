import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './App.css'

import ProtectedRoute from './components/ProtectedRoute.tsx'
import PublicOnlyRoute from './components/PublicOnlyRoute.tsx'
import AppLayout from './components/AppLayout.tsx'

import Home from './pages/PublicPages/Home.tsx'
import About from './pages/PublicPages/About.tsx'
import Login from './pages/PublicPages/Login.tsx'
import Signup from './pages/PublicPages/Signup.tsx'

import Dashboard from './pages/AuthenticatedPages/Dashboard.tsx'
import DiscoverPeople from './pages/AuthenticatedPages/DiscoverPeople.tsx'
import ExchangeRequest from './pages/AuthenticatedPages/ExchangeRequest.tsx'
import MyProfile from './pages/AuthenticatedPages/MyProfile.tsx'
import Chat from './pages/AuthenticatedPages/Chat.tsx'
import DebugSupabase from './pages/AuthenticatedPages/DebugSupabase.tsx'
import PersonProfile from './pages/AuthenticatedPages/PersonProfile.tsx'
function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Logged-out only */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/" element={<Home />} />
          <Route path="/login/*" element={<Login />} />
          <Route path="/signup/*" element={<Signup />} />
        </Route>

        {/* Open to everyone */}
        <Route path="/about" element={<About />} />

        {/* Logged-in only, all sharing one navbar */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/discover" element={<DiscoverPeople />} />
            <Route path="/requests" element={<ExchangeRequest />} />
            <Route path="/profile" element={<MyProfile />} />
            <Route path="/people/:userId" element={<PersonProfile />} />
            <Route path="/chat/:userId?" element={<Chat />} />
            <Route path="/debug" element={<DebugSupabase />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App