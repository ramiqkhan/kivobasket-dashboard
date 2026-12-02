import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { Card, CardHeader, ErrorState, Icon, Input, Loading, PageHeader, Stat, cx } from '../components/ui.jsx';
import { METHOD, STATUS, addDays, compactRs, num, rs, ymd } from '../lib/format.js';
import { useQuery } from '../lib/hooks.js';

const PRESETS = [
  { key: 'today', label: 'Today', range: () => [ymd(), ymd()] },
  { key: 'yesterday', label: 'Yesterday', range: () => [ymd(addDays(new Date(), -1)), ymd(addDays(new Date(), -1))] },
  { key: '7d', label: 'Last 7 days', range: () => [ymd(addDays(new Date(), -6)), ymd()] },
  { key: '30d', label: 'Last 30 days', range: () => [ymd(addDays(new Date(), -29)), ymd()] },
];

export default function OverviewPage() {
  const navigate = useNavigate();
  const [preset, setPreset] = useState('7d');
  const [custom, setCustom] = useState(() => PRESETS[2].range());
  const [from, to] = preset === 'custom' ? custom : PRESETS.find((p) => p.key === preset).range();
  const { data: s, error, reload } = useQuery(() => api.get('/admin/stats', { from, to }), [from, to], { interval: 30000 });
  const today = useQuery(() => api.get('/admin/stats', { from: ymd(), to: ymd() }), [], { interval: 30000 });

  const t = today.data;
  return (
    <>
      <PageHeader title="Overview" subtitle="How the store is doing, and what needs a hand right now." />

      {/* Needs attention: live, independent of the date range */}
      {t && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Attention icon="wallet" tone={t.pending_payments ? 'amber' : 'ok'} value={t.pending_payments} label="Payments to verify" sub="Wallet & Raast TIDs waiting" onClick={() => navigate('/orders?status=payment_pending')} />
          <Attention icon="orders" tone="ok" value={t.active_orders} label="Orders in progress" sub="Confirmed, packing or on the road" onClick={() => navigate('/orders')} />
          <Attention icon="stock" tone={t.out_of_stock_count ? 'rose' : t.low_stock_count ? 'amber' : 'ok'} value={t.low_stock_count} label="Low-stock variants" sub={t.out_of_stock_count ? `${t.out_of_stock_count} sold out` : 'Nothing sold out'} onClick={() => navigate('/stock?filter=low')} />
          <Attention icon="messages" tone={t.new_messages ? 'amber' : 'ok'} value={t.new_messages} label="Unhandled messages" sub="From the contact form" onClick={() => navigate('/messages')} />
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
          {PRESETS.map((p) => (
            <button key={p.key} type="button" onClick={() => setPreset(p.key)} className={cx('rounded-md px-3 py-1.5 text-[13px] font-medium', preset === p.key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50')}>{p.label}</button>
          ))}
          <button type="button" onClick={() => { setCustom([from, to]); setPreset('custom'); }} className={cx('rounded-md px-3 py-1.5 text-[13px] font-medium', preset === 'custom' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50')}>Custom</button>
        </div>
        {preset === 'custom' && (
          <div className="flex items-center gap-2">
            <Input type="date" value={custom[0]} max={custom[1]} onChange={(e) => setCustom([e.target.value, custom[1]])} className="w-40" aria-label="From" />
            <span className="text-slate-400">→</span>
            <Input type="date" value={custom[1]} min={custom[0]} max={ymd()} onChange={(e) => setCustom([custom[0], e.target.value])} className="w-40" aria-label="To" />
          </div>
        )}
      </div>

      {error && !s ? <ErrorState error={error} onRetry={reload} /> : !s ? <Loading /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Revenue" value={compactRs(s.revenue)} sub={`${rs(s.discount_given)} in discounts · ${rs(s.delivery_fees)} delivery fees`} icon="cash" />
            <Stat label="Orders" value={num(s.order_count)} sub={s.cancelled_count ? `${s.cancelled_count} cancelled (${Math.round((s.cancelled_count / Math.max(1, s.order_count)) * 100)}%)` : 'None cancelled'} icon="orders" />
            <Stat label="Average basket" value={rs(s.avg_basket)} sub="Cancelled orders excluded" icon="products" />
            <Stat label="Express share" value={`${Math.round(((s.by_slot.express || 0) / Math.max(1, (s.by_slot.express || 0) + (s.by_slot.evening || 0))) * 100)}%`} sub={`${s.by_slot.express || 0} express · ${s.by_slot.evening || 0} evening`} icon="bolt" />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
            <Card>
              <CardHeader title="Revenue by day" subtitle={s.daily.length > 1 ? `${s.daily.length} days` : 'Single day'} />
              <div className="p-5">{s.daily.length > 1 ? <DailyChart data={s.daily} /> : <SingleDay s={s} />}</div>
            </Card>
            <Card>
              <CardHeader title="Orders by status" subtitle="In this date range" />
              <div className="space-y-2.5 p-5">
                {Object.keys(STATUS).map((k) => (
                  <HBar key={k} label={STATUS[k].label} value={s.by_status[k] || 0} max={Math.max(1, ...Object.values(s.by_status))} tone={STATUS[k].tone} onClick={() => navigate(`/orders?status=${k}`)} />
                ))}
              </div>
            </Card>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
            <Card>
              <CardHeader title="Top products" subtitle="By revenue" />
              {s.top_products.length ? (
                <ol className="divide-y divide-slate-100">
                  {s.top_products.map((p, i) => (
                    <li key={p.name} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                      <span className="w-4 text-xs font-medium text-slate-400 tabular-nums">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-slate-800">{p.name}</span>
                      <span className="text-xs text-slate-500 tabular-nums">{p.qty} sold</span>
                      <span className="w-24 text-right font-medium text-slate-900 tabular-nums">{rs(p.revenue)}</span>
                    </li>
                  ))}
                </ol>
              ) : <p className="p-5 text-sm text-slate-500">No sales in this range.</p>}
            </Card>
            <Card>
              <CardHeader title="Orders by area" subtitle="Top 8" />
              <div className="space-y-2.5 p-5">
                {s.by_area.length ? s.by_area.map((a) => <HBar key={a.area} label={a.area} value={a.orders} max={s.by_area[0].orders} extra={compactRs(a.revenue)} />) : <p className="text-sm text-slate-500">No orders in this range.</p>}
              </div>
            </Card>
            <Card>
              <CardHeader title="Payment methods" subtitle="Share of orders" />
              <div className="p-5">
                <Split
                  parts={['cod', 'wallet', 'raast'].map((m, i) => ({ label: METHOD[m], value: s.by_payment[m] || 0, color: ['bg-emerald-600', 'bg-sky-500', 'bg-violet-500'][i] }))}
                />
                <div className="mt-6">
                  <p className="mb-2 text-[13px] font-medium text-slate-700">Delivery slot</p>
                  <Split parts={[{ label: 'Express', value: s.by_slot.express || 0, color: 'bg-orange-500' }, { label: 'Evening', value: s.by_slot.evening || 0, color: 'bg-slate-700' }]} />
                </div>
              </div>
            </Card>
          </div>
        </>
      )}
    </>
  );
}

function Attention({ icon, tone, value, label, sub, onClick }) {
  const tones = { amber: 'bg-amber-50 ring-amber-200 text-amber-900', rose: 'bg-rose-50 ring-rose-200 text-rose-900', ok: 'bg-white ring-slate-200 text-slate-900' };
  const iconTone = { amber: 'bg-amber-100 text-amber-700', rose: 'bg-rose-100 text-rose-700', ok: 'bg-emerald-50 text-emerald-600' };
  return (
    <button type="button" onClick={onClick} className={cx('group flex items-center gap-3 rounded-xl p-4 text-left ring-1 transition hover:shadow-sm', tones[tone])}>
      <span className={cx('grid size-10 shrink-0 place-items-center rounded-lg', iconTone[tone])}><Icon name={icon} className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-2xl leading-none font-semibold tabular-nums">{value}</p>
        <p className="mt-1 text-[13px] font-medium">{label}</p>
        <p className="truncate text-xs opacity-70">{sub}</p>
      </div>
      <Icon name="chevronRight" className="size-4 opacity-40 group-hover:opacity-80" />
    </button>
  );
}

function DailyChart({ data }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const step = Math.ceil(data.length / 8);
  const ticks = [1, 0.5, 0].map((f) => Math.round(max * f));
  return (
    <div className="flex gap-3">
      <div className="flex h-52 flex-col justify-between pb-6 text-right text-[11px] text-slate-400 tabular-nums">
        {ticks.map((t) => <span key={t}>{t >= 1000 ? `${Math.round(t / 1000)}k` : t}</span>)}
      </div>
      <div className="relative min-w-0 flex-1">
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
          {ticks.map((t) => <div key={t} className="border-t border-dashed border-slate-200" />)}
        </div>
        <div className="relative flex h-52 items-end gap-[3px] pb-6" onMouseLeave={() => setHover(null)}>
          {data.map((d, i) => {
            const day = new Date(`${d.date}T12:00:00`);
            return (
              <div key={d.date} className="relative flex h-full flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)}>
                <div className={cx('w-full rounded-t-[3px] transition-colors', hover === i ? 'bg-emerald-700' : 'bg-emerald-500')} style={{ height: `${(d.revenue / max) * 100}%`, minHeight: d.revenue ? 2 : 0 }} />
                {(i % step === 0 || i === data.length - 1) && (
                  <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[11px] whitespace-nowrap text-slate-400">{day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                )}
                {hover === i && (
                  <div className={cx('absolute bottom-full z-10 mb-2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg', i > data.length / 2 ? 'right-0' : 'left-0')}>
                    <p className="font-medium">{day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                    <p className="text-slate-300">{rs(d.revenue)} · {d.orders} orders</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SingleDay({ s }) {
  return (
    <div className="grid h-52 place-items-center text-center">
      <div>
        <p className="text-4xl font-semibold tracking-tight text-slate-900 tabular-nums">{rs(s.revenue)}</p>
        <p className="mt-1 text-sm text-slate-500">from {s.order_count - s.cancelled_count} orders · pick a longer range to see a trend</p>
      </div>
    </div>
  );
}

const BAR_TONES = { slate: 'bg-slate-400', amber: 'bg-amber-400', sky: 'bg-sky-500', violet: 'bg-violet-500', orange: 'bg-orange-500', emerald: 'bg-emerald-500', rose: 'bg-rose-400' };
function HBar({ label, value, max, tone = 'emerald', extra, onClick }) {
  const Cmp = onClick ? 'button' : 'div';
  return (
    <Cmp type={onClick ? 'button' : undefined} onClick={onClick} className={cx('block w-full text-left', onClick && 'group')}>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
        <span className={cx('truncate text-slate-700', onClick && 'group-hover:text-slate-900 group-hover:underline')}>{label}</span>
        <span className="shrink-0 text-slate-900 tabular-nums"><b className="font-semibold">{value}</b>{extra && <span className="ml-2 text-xs text-slate-500">{extra}</span>}</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-100">
        <div className={cx('h-full rounded-full', BAR_TONES[tone])} style={{ width: `${(value / max) * 100}%` }} />
      </div>
    </Cmp>
  );
}

function Split({ parts }) {
  const total = Math.max(1, parts.reduce((s, p) => s + p.value, 0));
  return (
    <>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {parts.map((p) => p.value > 0 && <div key={p.label} className={p.color} style={{ width: `${(p.value / total) * 100}%` }} />)}
      </div>
      <ul className="mt-3 space-y-1.5 text-[13px]">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className={cx('size-2.5 rounded-sm', p.color)} />
            <span className="flex-1 text-slate-700">{p.label}</span>
            <span className="text-slate-500 tabular-nums">{p.value}</span>
            <span className="w-10 text-right font-medium text-slate-900 tabular-nums">{Math.round((p.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </>
  );
}
