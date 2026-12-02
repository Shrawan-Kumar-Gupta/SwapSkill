interface ProfileCardProps {
  name: string
  image: string
  teach: string
  learn: string
  online?: boolean
  className?: string
}

function ProfileCard({
  name,
  image,
  teach,
  learn,
  online = false,
  className = '',
}: ProfileCardProps) {
  return (
    <article
      className={`w-60 rounded-3xl bg-white p-3 shadow-2xl shadow-indigo-200/60 sm:w-64 ${className}`}
    >
      <div className="relative">
        <img
          src={image}
          alt={name}
          className="h-52 w-full rounded-2xl object-cover"
        />
        {online && (
          <span className="absolute right-3 top-3 h-4 w-4 rounded-full border-2 border-white bg-green-500" />
        )}
      </div>

      <h3 className="mt-3 px-1 text-lg font-bold text-[#14104a]">{name}</h3>

      <div className="space-y-1 px-1 pb-2 text-sm text-slate-600">
        <p>🎓 Can teach: {teach}</p>
        <p>🎯 Wants to learn: {learn}</p>
      </div>
    </article>
  )
}

export default ProfileCard