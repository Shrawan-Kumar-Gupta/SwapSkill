import { SignUp } from '@clerk/react'
import { Link } from 'react-router-dom'

function Signup() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#fdfbff] px-4">
      <div className="pointer-events-none absolute -right-40 -top-20 h-[460px] w-[640px] rounded-full bg-violet-200/60 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 bottom-0 h-72 w-96 rounded-full bg-emerald-100/70 blur-3xl" />

      <Link
        to="/"
        className="relative z-10 mb-8 text-3xl font-extrabold tracking-tight text-[#14104a]"
      >
        Skill<span className="text-indigo-600">Swap</span>
      </Link>

      <div className="relative z-10">
        <SignUp
          routing="path"
          path="/signup"
          signInUrl="/login"
          fallbackRedirectUrl="/dashboard"
        />
      </div>
    </div>
  )
}

export default Signup