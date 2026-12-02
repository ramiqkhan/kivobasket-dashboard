import { useState } from 'react';
import { Button, Field, Input } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5">
            <div className="grid size-10 place-items-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 10h14l-1.5 9.5a1 1 0 0 1-1 .5h-9a1 1 0 0 1-1-.5zM9 10l3-6 3 6" /></svg>
            </div>
            <div className="leading-tight">
              <p className="font-semibold text-slate-900">Kivo Basket</p>
              <p className="text-xs text-slate-500">Staff dashboard</p>
            </div>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h1>
          <p className="mt-1 text-sm text-slate-500">Orders, payments, stock and catalog in one place.</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <Field label="Email">
              <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@kivobasket.pk" />
            </Field>
            <Field label="Password">
              <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{error}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>Sign in</Button>
          </form>

        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-slate-900 lg:block">
        <img src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1400&q=70" alt="" className="absolute inset-0 size-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/40 to-emerald-900/30" />
        <div className="absolute inset-x-0 bottom-0 p-12 text-white">
          <p className="text-sm font-medium text-emerald-300">Karachi’s monthly rashan, delivered</p>
          <p className="mt-2 max-w-md text-3xl leading-tight font-semibold tracking-tight">Every order checked, packed and on its way in 30 minutes.</p>
        </div>
      </div>
    </div>
  );
}
