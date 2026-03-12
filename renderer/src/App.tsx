import { Dashboard } from './components/Dashboard';
import { useAuth } from './hooks/useAuth';

export default function App() {
  const { authenticated, checking, login } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="flex items-center justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 text-sm font-bold text-white">
            D
          </div>
          <span className="text-xl font-semibold text-white">Dice</span>
        </div>
        <div className="flex items-center gap-3">
          {checking ? (
            <span className="text-sm text-white/70">Checking session...</span>
          ) : authenticated ? (
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-sm font-medium text-white/80">Connected</span>
            </div>
          ) : (
            <button
              onClick={login}
              className="rounded-lg bg-white px-4 py-1.5 text-sm font-medium text-indigo-600 transition-colors hover:bg-white/90"
            >
              Login to Dice
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 p-6">
        <Dashboard authenticated={authenticated} />
      </main>
    </div>
  );
}
