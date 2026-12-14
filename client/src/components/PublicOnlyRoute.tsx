import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@clerk/react'

function PublicOnlyRoute() {
  const { isLoaded, isSignedIn } = useAuth()

  // Clerk needs a moment to check the session, so show a spinner first.
  // This also prevents the home page from flashing before the redirect.
  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fdfbff]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    )
  }

  // Logged in: go straight to the dashboard
  if (isSignedIn) {
    return <Navigate to="/dashboard" replace />
  }

  // Logged out: show the page
  return <Outlet />
}

export default PublicOnlyRoute