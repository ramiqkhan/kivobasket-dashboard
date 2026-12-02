import { useState } from 'react';
import { api } from '../api/client.js';
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Loading, Modal, PageHeader, Select, Table, Td, Th, Toggle, useToast } from '../components/ui.jsx';
import { date, rs } from '../lib/format.js';
import { useAction, useQuery } from '../lib/hooks.js';

function promoState(p) {
  const now = Date.now();
  if (!p.is_active) return { label: 'Paused', tone: 'slate' };
  if (p.ends_at && new Date(p.ends_at).getTime() < now) return { label: 'Ended', tone: 'slate' };
  if (p.starts_at && new Date(p.starts_at).getTime() > now) return { label: 'Scheduled', tone: 'sky' };
  if (p.usage_limit && p.used_count >= p.usage_limit) return { label: 'Used up', tone: 'amber' };
  return { label: 'Live', tone: 'emerald' };
}
const describe = (p) => `${p.type === 'percent' ? `${p.value}% off` : `${rs(p.value)} off`}${p.max_discount ? `, up to ${rs(p.max_discount)}` : ''}${p.min_subtotal ? ` on ${rs(p.min_subtotal)}+` : ''}`;

export default function PromosPage() {
  const toast = useToast();
  const [act, pending] = useAction(toast);
  const promos = useQuery(() => api.get('/admin/promo-codes'), []);
  const [open, setOpen] = useState(false);

  const toggle = (p) => act(p.id, async () => {
    const u = await api.patch(`/admin/promo-codes/${p.id}`, { is_active: !p.is_active });
    promos.setData((all) => all.map((x) => (x.id === u.id ? u : x)));
  }, p.is_active ? `${p.code} paused` : `${p.code} is live`);

  return (
    <>
      <PageHeader title="Promo codes" subtitle="Codes are checked on the server at checkout, so private codes stay private." actions={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>New code</Button>} />
      <Card>
        {promos.error && !promos.data ? <div className="p-4"><ErrorState error={promos.error} onRetry={promos.reload} /></div> : !promos.data ? <Loading /> : promos.data.length === 0 ? <Empty icon="promos" title="No promo codes yet" /> : (
          <Table>
            <thead><tr><Th>Code</Th><Th>Discount</Th><Th align="right">Uses</Th><Th>Dates</Th><Th>Limits</Th><Th>Status</Th><Th>Active</Th></tr></thead>
            <tbody>
              {promos.data.map((p) => {
                const s = promoState(p);
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <Td><span className="rounded-md bg-slate-900 px-2 py-1 font-mono text-xs font-semibold tracking-wider text-white">{p.code}</span></Td>
                    <Td className="text-slate-700">{describe(p)}</Td>
                    <Td align="right"><b className="font-semibold text-slate-900">{p.used_count}</b>{p.usage_limit && <span className="text-slate-500"> / {p.usage_limit}</span>}</Td>
                    <Td className="text-xs whitespace-nowrap text-slate-600">{p.starts_at || p.ends_at ? `${p.starts_at ? date(p.starts_at) : 'Now'} → ${p.ends_at ? date(p.ends_at) : 'no end'}` : 'Always'}</Td>
                    <Td className="text-xs text-slate-600">{p.per_customer_limit ? `${p.per_customer_limit} per customer` : 'Unlimited per customer'}</Td>
                    <Td><Badge tone={s.tone} dot>{s.label}</Badge></Td>
                    <Td><Toggle checked={p.is_active} disabled={pending === p.id} onChange={() => toggle(p)} label={`Activate ${p.code}`} /></Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      {open && <PromoModal onClose={() => setOpen(false)} onSaved={(p) => { promos.setData((all) => [p, ...all]); setOpen(false); }} />}
    </>
  );
}

function PromoModal({ onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ code: '', type: 'percent', value: '', min_subtotal: '', max_discount: '', starts_at: '', ends_at: '', usage_limit: '', per_customer_limit: '1' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function save() {
    setBusy(true);
    try {
      const n = (v) => (v === '' ? null : Number(v));
      const p = await api.post('/admin/promo-codes', {
        code: f.code, type: f.type, value: Number(f.value), min_subtotal: n(f.min_subtotal) || 0, max_discount: n(f.max_discount),
        starts_at: f.starts_at ? new Date(`${f.starts_at}T00:00:00`).toISOString() : null,
        ends_at: f.ends_at ? new Date(`${f.ends_at}T23:59:59`).toISOString() : null,
        usage_limit: n(f.usage_limit), per_customer_limit: n(f.per_customer_limit),
      });
      toast(`${p.code} created`, 'success');
      onSaved(p);
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const example = Number(f.value) > 0 ? (() => {
    const sub = Math.max(Number(f.min_subtotal) || 0, 5000);
    let d = f.type === 'percent' ? Math.round((sub * Number(f.value)) / 100) : Number(f.value);
    if (f.max_discount) d = Math.min(d, Number(f.max_discount));
    return `A ${rs(sub)} basket gets ${rs(d)} off.`;
  })() : null;

  return (
    <Modal open onClose={onClose} title="New promo code" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!f.code || !f.value} onClick={save}>Create code</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Code" className="sm:col-span-2"><Input value={f.code} onChange={(e) => setF((x) => ({ ...x, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') }))} placeholder="EID20" className="font-mono tracking-wider" /></Field>
        <Field label="Type">
          <Select value={f.type} onChange={set('type')}><option value="percent">Percent off</option><option value="flat">Flat rupees off</option></Select>
        </Field>
        <Field label={f.type === 'percent' ? 'Percent' : 'Amount'}><Input type="number" min="1" value={f.value} onChange={set('value')} prefix={f.type === 'flat' ? 'Rs.' : '%'} /></Field>
        <Field label="Minimum basket"><Input type="number" min="0" value={f.min_subtotal} onChange={set('min_subtotal')} prefix="Rs." placeholder="0" /></Field>
        <Field label="Max discount" hint="Caps percent codes"><Input type="number" min="0" value={f.max_discount} onChange={set('max_discount')} prefix="Rs." placeholder="No cap" /></Field>
        <Field label="Starts"><Input type="date" value={f.starts_at} onChange={set('starts_at')} /></Field>
        <Field label="Ends"><Input type="date" value={f.ends_at} min={f.starts_at} onChange={set('ends_at')} /></Field>
        <Field label="Total uses"><Input type="number" min="1" value={f.usage_limit} onChange={set('usage_limit')} placeholder="Unlimited" /></Field>
        <Field label="Uses per customer"><Input type="number" min="1" value={f.per_customer_limit} onChange={set('per_customer_limit')} placeholder="Unlimited" /></Field>
      </div>
      {example && <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-emerald-200">{example}</p>}
    </Modal>
  );
}
