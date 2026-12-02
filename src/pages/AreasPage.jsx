import { useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { Badge, Button, Card, ErrorState, Field, Input, Loading, Modal, PageHeader, SearchInput, Select, Tabs, Toggle, cx, useToast } from '../components/ui.jsx';
import { rs } from '../lib/format.js';
import { useAction, useQuery } from '../lib/hooks.js';

export default function AreasPage() {
  const toast = useToast();
  const [act, pending] = useAction(toast);
  const data = useQuery(() => api.get('/admin/delivery-areas'), []);
  const settings = useQuery(() => api.get('/admin/settings'), []);
  // City ids come from the API (MongoDB ids), so default to the first city once loaded
  const [selectedCity, setCity] = useState(null);
  const city = selectedCity ?? data.data?.cities?.[0]?.id ?? null;
  const [q, setQ] = useState('');
  const [feeFor, setFeeFor] = useState(null);
  const [adding, setAdding] = useState(false);

  const areas = useMemo(() => (data.data?.areas || []).filter((a) => a.city_id === city && (!q || a.name.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => a.name.localeCompare(b.name)), [data.data, city, q]);
  const update = (a, body, msg) => act(a.id, async () => {
    const u = await api.patch(`/admin/delivery-areas/${a.id}`, body);
    data.setData((d) => ({ ...d, areas: d.areas.map((x) => (x.id === u.id ? { ...x, ...u } : x)) }));
  }, msg);

  if (data.error && !data.data) return <ErrorState error={data.error} onRetry={data.reload} />;
  if (!data.data) return <Loading />;
  const cityTabs = data.data.cities.map((c) => {
    const inCity = data.data.areas.filter((a) => a.city_id === c.id);
    return { value: c.id, label: c.name, count: `${inCity.filter((a) => a.is_active).length}/${inCity.length}` };
  });
  const defaultFee = settings.data?.delivery_fee ?? 149;

  return (
    <>
      <PageHeader
        title="Delivery areas"
        subtitle={`Turned-off areas disappear from checkout. Default fee ${rs(defaultFee)}, free from ${rs(settings.data?.free_delivery_threshold ?? 2500)}.`}
        actions={<Button variant="primary" onClick={() => setAdding(true)}>Add area</Button>}
      />
      <Card>
        <div className="space-y-3 border-b border-slate-100 p-4">
          <Tabs tabs={cityTabs} value={city} onChange={setCity} />
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Find an area" className="min-w-60 flex-1" />
            <Button size="sm" disabled={!!pending} onClick={async () => { for (const a of areas.filter((x) => !x.is_active)) await update(a, { is_active: true }); }}>Turn all on</Button>
            <Button size="sm" disabled={!!pending} onClick={async () => { for (const a of areas.filter((x) => x.is_active)) await update(a, { is_active: false }); }}>Turn all off</Button>
          </div>
        </div>
        {areas.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">No areas in {cityTabs.find((c) => c.value === city)?.label} yet. Add the first one to start delivering there.</p>
        ) : (
          <ul className="grid sm:grid-cols-2 xl:grid-cols-3">
            {areas.map((a) => (
              <li key={a.id} className={cx('flex items-center gap-3 border-b border-slate-100 px-4 py-3 sm:border-r', !a.is_active && 'bg-slate-50/80')}>
                <Toggle checked={a.is_active} disabled={pending === a.id} onChange={(v) => update(a, { is_active: v }, `${a.name} ${v ? 'on' : 'off'}`)} label={`Deliver to ${a.name}`} />
                <div className="min-w-0 flex-1">
                  <p className={cx('truncate text-sm font-medium', a.is_active ? 'text-slate-900' : 'text-slate-400')}>{a.name}</p>
                  <p className="text-xs text-slate-500">{a.orders_30d} orders in 30 days</p>
                </div>
                <button type="button" onClick={() => setFeeFor(a)} className="shrink-0">
                  {a.delivery_fee_override !== null ? <Badge tone="orange">{rs(a.delivery_fee_override)}</Badge> : <span className="text-xs text-slate-400 hover:text-slate-700">Default fee</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {feeFor && <FeeModal a={feeFor} defaultFee={defaultFee} onClose={() => setFeeFor(null)} onSave={async (v) => { await update(feeFor, { delivery_fee_override: v }, 'Fee saved'); setFeeFor(null); }} />}
      {adding && <AddModal cities={data.data.cities} city={city} onClose={() => setAdding(false)} onSaved={(a) => { data.setData((d) => ({ ...d, areas: [...d.areas, a] })); setCity(a.city_id); setAdding(false); }} />}
    </>
  );
}

function FeeModal({ a, defaultFee, onClose, onSave }) {
  const [v, setV] = useState(a.delivery_fee_override ?? '');
  return (
    <Modal open size="sm" onClose={onClose} title={`Delivery fee · ${a.name}`} subtitle="Applies below the free-delivery threshold" footer={<>
      <Button onClick={() => onSave(null)}>Use default ({rs(defaultFee)})</Button>
      <Button variant="primary" disabled={v === ''} onClick={() => onSave(Number(v))}>Save</Button>
    </>}>
      <Field label="Fee for this area"><Input type="number" min="0" prefix="Rs." value={v} onChange={(e) => setV(e.target.value)} placeholder={String(defaultFee)} /></Field>
    </Modal>
  );
}

function AddModal({ cities, city, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ city_id: city, name: '', delivery_fee_override: '' });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const a = await api.post('/admin/delivery-areas', { ...f, delivery_fee_override: f.delivery_fee_override === '' ? null : Number(f.delivery_fee_override) });
      toast(`${a.name} added`, 'success');
      onSaved(a);
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal open size="sm" onClose={onClose} title="Add delivery area" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!f.name.trim()} onClick={save}>Add</Button></>}>
      <div className="grid gap-3">
        <Field label="City"><Select value={f.city_id} onChange={(e) => setF((x) => ({ ...x, city_id: e.target.value }))}>{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Area name"><Input value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} placeholder="Gulberg III" /></Field>
        <Field label="Fee override" hint="Leave empty to use the default fee"><Input type="number" min="0" prefix="Rs." value={f.delivery_fee_override} onChange={(e) => setF((x) => ({ ...x, delivery_fee_override: e.target.value }))} /></Field>
      </div>
    </Modal>
  );
}
