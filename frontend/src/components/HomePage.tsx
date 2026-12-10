const APP_NAME = import.meta.env.VITE_APP_NAME || 'Concurrent Math Game'

export default function HomePage({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Decorative background blobs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/20 rounded-full blur-[100px] animate-pulse-slow"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/20 rounded-full blur-[100px] animate-pulse-slow delay-1000"></div>

      <div className="z-10 flex flex-col items-center gap-10 bg-white/5 backdrop-blur-xl border border-white/10 p-12 rounded-3xl shadow-2xl max-w-lg w-full text-center">
        <div className="space-y-4">
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-br from-white via-cyan-100 to-cyan-400 bg-clip-text text-transparent drop-shadow-sm">
            {APP_NAME}
          </h1>
          <p className="text-slate-400 text-lg">
            Solve the math problem before everyone else. Only one winner per round.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full">
          <button
            onClick={onCreate}
            className="flex-1 px-8 py-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-lg transition-all hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(6,182,212,0.4)]"
          >
            Create Game
          </button>
          <button
            onClick={onJoin}
            className="flex-1 px-8 py-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold text-lg transition-all hover:scale-105 active:scale-95"
          >
            Join Game
          </button>
        </div>
      </div>
    </div>
  )
}