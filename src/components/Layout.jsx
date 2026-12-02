import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../lib/auth.jsx';
import { playNewOrderChime } from '../lib/hooks.js';
import { Icon, cx, useToast } from './ui.jsx';

const NAV = [
  { group: 'Operations', items: [
    { to: '/orders', label: 'Orders', icon: 'orders', area: 'orders', badge: 'payments' },
    { to: '/overview', label: 'Overview', icon: 'overview', area: 'overview' },
    { to: '/messages', label: 'Messages', icon: 'messages', area: 'messages', badge: 'messages' },
  ] },
  { group: 'Catalog', items: [
    { to: '/products', label: 'Products', icon: 'products', area: 'products' },
    { to: '/stock', label: 'Stock', icon: 'stock', area: 'stock', badge: 'stock' },
    { to: '/catalog', label: 'Categories & bundles', icon: 'catalog', area: 'catalog' },
    { to: '/promos', label: 'Promo codes', icon: 'promos', area: 'promos' },
    { to: '/areas', label: 'Delivery areas', icon: 'areas', area: 'areas' },
  ] },
  { group: 'Admin', items: [{ to: '/settings', label: 'Settings', icon: 'settings', area: 'settings' }] },
];

const ROLE_LABEL = { owner: 'Owner', manager: 'Manager', packer: 'Packer' };
const SOUND_KEY = 'kivo-admin-sound';

export default function Layout() {
  const { user, can, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [badges, setBadges] = useState({});
  const [sound, setSound] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off');
  const latest = useRef(null);
  const soundRef = useRef(sound);
  soundRef.current = sound;

  useEffect(() => setMobileOpen(false), [location.pathname]);

  // Live watcher: new orders → chime + toast + event; badge counts for the sidebar.
  const poll = useCallback(async () => {
    try {
      const res = await api.get('/admin/orders', { page: 1 });
      const next = { payments: res.counts.payment_pending || 0 };
      if (latest.current !== null && res.latest_id > latest.current) {
        const fresh = res.items.filter((o) => o.id > latest.current);
        if (soundRef.current) playNewOrderChime();
        for (const o of fresh.slice(0, 3))
          toast(`New order ${o.order_number} · ${o.customer_name} · ${o.delivery_slot === 'express' ? 'EXPRESS' : 'Evening'}`, 'info');
        window.dispatchEvent(new CustomEvent('kivo:new-order', { detail: fresh }));
        document.title = `(${fresh.length}) New order · Kivo Admin`;
        setTimeout(() => (document.title = 'Kivo Basket Admin'), 8000);
      }
      latest.current = res.latest_id;
      if (can('messages')) next.messages = (await api.get('/admin/contact-messages', { status: 'new' })).length;
      if (can('stock')) {
        const [vars, settings] = await Promise.all([api.get('/admin/variants'), api.get('/admin/settings')]);
        next.stock = vars.filter((v) => v.is_active && v.stock_qty <= settings.low_stock_threshold).length;
      }
      setBadges(next);
    } catch {
      /* the page itself shows errors */
    }
  }, [can, toast]);

  useEffect(() => {
    poll();
    const t = setInterval(poll, 15000);
    const onChange = () => poll();
    window.addEventListener('kivo:data-changed', onChange);
    return () => {
      clearInterval(t);
      window.removeEventListener('kivo:data-changed', onChange);
    };
  }, [poll]);

  const toggleSound = () => {
    const v = !sound;
    setSound(v);
    localStorage.setItem(SOUND_KEY, v ? 'on' : 'off');
    if (v) playNewOrderChime();
  };

  const sidebar = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-6">
        <div className="grid size-9 place-items-center rounded-xl bg-emerald-600 text-white shadow-sm">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 10h14l-1.5 9.5a1 1 0 0 1-1 .5h-9a1 1 0 0 1-1-.5zM9 10l3-6 3 6" /></svg>
        </div>
        <div className="leading-tight">
          <p className="font-semibold text-white">Kivo Basket</p>
          <p className="text-xs text-slate-400">Admin</p>
        </div>
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto px-3">
        {NAV.map((g) => {
          const items = g.items.filter((i) => can(i.area));
          if (!items.length) return null;
          return (
            <div key={g.group}>
              <p className="mb-1.5 px-2 text-[11px] font-medium tracking-wider text-slate-500 uppercase">{g.group}</p>
              <ul className="space-y-0.5">
                {items.map((i) => (
                  <li key={i.to}>
                    <NavLink
                      to={i.to}
                      className={({ isActive }) => cx('flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors', isActive ? 'bg-white/10 font-medium text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white')}
                    >
                      <Icon name={i.icon} className="size-[18px] opacity-80" />
                      <span className="flex-1">{i.label}</span>
                      {i.badge && badges[i.badge] > 0 && (
                        <span className={cx('rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums', i.badge === 'stock' ? 'bg-rose-500/20 text-rose-200' : 'bg-amber-400 text-amber-950')}>{badges[i.badge]}</span>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
          <div className="grid size-8 place-items-center rounded-full bg-emerald-500/20 text-sm font-semibold text-emerald-200">{user.name[0]}</div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="text-xs text-slate-400">{ROLE_LABEL[user.role]}</p>
          </div>
          <button type="button" onClick={() => { logout(); navigate('/login'); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="Sign out" aria-label="Sign out">
            <Icon name="logout" className="size-4" />
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-svh bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 bg-slate-900 lg:block print:hidden">{sidebar}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-slate-900">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-60 print:pl-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-slate-200 bg-white/85 px-4 backdrop-blur lg:px-8 print:hidden">
          <button type="button" className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Icon name="menu" className="size-5" />
          </button>
          <div className="flex-1" />
          <button type="button" onClick={toggleSound} className={cx('rounded-lg p-2 transition-colors', sound ? 'text-emerald-700 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100')} title={sound ? 'New-order sound on' : 'New-order sound off'} aria-label="Toggle new-order sound">
            <Icon name={sound ? 'bell' : 'bellOff'} className="size-[18px]" />
          </button>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8 print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
