import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { Badge, Button, Card, CardHeader, Empty, ErrorState, Field, Input, Loading, Modal, PageHeader, SearchInput, Select, Table, Tabs, Td, Th, cx, useToast } from '../components/ui.jsx';
import { ago, rs } from '../lib/format.js';
import { useQuery } from '../lib/hooks.js';

const REASONS = { add: ['Received from supplier', 'Customer return (resaleable)', 'Count correction'], remove: ['Damaged / expired', 'Count correction', 'Used for replacement'], set: ['Stock count', 'Count correction'] };

export default function StockPage() {
  const [params, setParams] = useSearchParams();
  const filter = params.get('filter') || 'all';
  const [q, setQ] = useState('');
  const variants = useQuery(() => api.get('/admin/variants'), []);
  const settings = useQuery(() => api.get('/admin/settings'), []);
  const moves = useQuery(() => api.get('/admin/stock-movements'), []);
  const [adjust, setAdjust] = useState(null);
  const low = settings.data?.low_stock_threshold ?? 10;

  const all = useMemo(() => (variants.data || []).filter((v) => v.is_active && v.product_active !== false), [variants.data]);
  const counts = { all: all.length, low: all.filter((v) => v.stock_qty <= low && v.stock_qty > 0).length, out: all.filter((v) => v.stock_qty === 0).length };
  const list = useMemo(() => {
    const n = q.toLowerCase();
    return all
      .filter((v) => (filter === 'low' ? v.stock_qty <= low : filter === 'out' ? v.stock_qty === 0 : true))
      .filter((v) => !n || `${v.sku} ${v.product_name} ${v.label} ${v.brand}`.toLowerCase().includes(n))
      .sort((a, b) => (filter === 'all' ? a.sku.localeCompare(b.sku) : a.stock_qty - b.stock_qty));
  }, [all, filter, q, low]);

  return (
    <>
      <PageHeader title="Stock" subtitle={`Every live variant by SKU. Low stock means ${low} or fewer left (change it in Settings).`} />
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card>
          <div className="space-y-3 border-b border-slate-100 p-4">
            <Tabs value={filter} onChange={(v) => setParams(v === 'all' ? {} : { filter: v }, { replace: true })} tabs={[{ value: 'all', label: 'All', count: counts.all }, { value: 'low', label: 'Low', count: counts.low + counts.out, alert: counts.low + counts.out > 0 }, { value: 'out', label: 'Sold out', count: counts.out, alert: counts.out > 0 }]} />
            <SearchInput value={q} onChange={setQ} placeholder="SKU or product" />
          </div>
          {variants.error && !variants.data ? <div className="p-4"><ErrorState error={variants.error} onRetry={variants.reload} /></div> : !variants.data ? <Loading /> : list.length === 0 ? <Empty icon="stock" title={filter === 'all' ? 'No variants match' : 'Nothing running low'} /> : (
            <Table>
              <thead><tr><Th>SKU</Th><Th>Product</Th><Th align="right">Price</Th><Th align="right">In stock</Th><Th /></tr></thead>
              <tbody>
                {list.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <Td className="font-mono text-xs text-slate-700">{v.sku}</Td>
                    <Td>
                      <p className="font-medium text-slate-900">{v.product_name}</p>
                      <p className="text-xs text-slate-500">{v.label}</p>
                    </Td>
                    <Td align="right" className="text-slate-600">{rs(v.price)}</Td>
                    <Td align="right">
                      <div className="flex items-center justify-end gap-2">
                        {v.stock_qty === 0 ? <Badge tone="rose">Sold out</Badge> : v.stock_qty <= low ? <Badge tone="amber">Low</Badge> : null}
                        <span className={cx('w-10 text-base font-semibold tabular-nums', v.stock_qty === 0 ? 'text-rose-600' : v.stock_qty <= low ? 'text-amber-700' : 'text-slate-900')}>{v.stock_qty}</span>
                      </div>
                    </Td>
                    <Td align="right"><Button size="sm" onClick={() => setAdjust(v)}>Adjust</Button></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card className="self-start">
          <CardHeader title="Recent stock changes" />
          {!moves.data ? <Loading /> : moves.data.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No changes yet. Orders reserve stock and adjustments show up here.</p> : (
            <ul className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto">
              {moves.data.map((m) => (
                <li key={m.id} className="flex items-start gap-3 px-5 py-2.5 text-sm">
                  <span className={cx('w-12 shrink-0 text-right font-semibold tabular-nums', m.delta > 0 ? 'text-emerald-700' : 'text-rose-600')}>{m.delta > 0 ? '+' : ''}{m.delta}</span>
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-slate-700">{m.sku} <span className="font-sans text-slate-400">→ {m.qty_after}</span></p>
                    <p className="truncate text-xs text-slate-500">{m.reason} · {m.by} · {ago(m.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {adjust && (
        <AdjustModal
          v={adjust}
          onClose={() => setAdjust(null)}
          onSaved={(updated) => {
            variants.setData((vs) => vs.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
            moves.reload();
            setAdjust(null);
            window.dispatchEvent(new Event('kivo:data-changed'));
          }}
        />
      )}
    </>
  );
}

function AdjustModal({ v, onClose, onSaved }) {
  const toast = useToast();
  const [mode, setMode] = useState('add');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState(REASONS.add[0]);
  const [busy, setBusy] = useState(false);
  const n = Math.round(Number(qty));
  const after = !qty ? v.stock_qty : mode === 'set' ? n : mode === 'add' ? v.stock_qty + n : v.stock_qty - n;

  async function save() {
    setBusy(true);
    try {
      const body = mode === 'set' ? { mode: 'set', qty: n, reason } : { mode: 'adjust', qty: mode === 'add' ? n : -n, reason };
      const updated = await api.patch(`/admin/variants/${v.id}/stock`, body);
      toast(`${v.sku}: ${v.stock_qty} → ${updated.stock_qty}`, 'success');
      onSaved(updated);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open size="sm" onClose={onClose} title={`Adjust ${v.sku}`} subtitle={`${v.product_name} · ${v.label}`} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!qty || !(n >= 0) || after < 0 || !reason.trim()} onClick={save}>Save</Button></>}>
      <div className="mb-4 grid grid-cols-3 rounded-lg bg-slate-100 p-0.5 text-[13px] font-medium">
        {[['add', 'Add'], ['remove', 'Remove'], ['set', 'Set count']].map(([k, l]) => (
          <button key={k} type="button" onClick={() => { setMode(k); setReason(REASONS[k][0]); }} className={cx('rounded-md py-1.5', mode === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600')}>{l}</button>
        ))}
      </div>
      <Field label={mode === 'set' ? 'Counted on shelf' : 'Quantity'}>
        <Input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
      </Field>
      <Field label="Reason" className="mt-3">
        <Select value={REASONS[mode].includes(reason) ? reason : '__other'} onChange={(e) => setReason(e.target.value === '__other' ? '' : e.target.value)}>
          {REASONS[mode].map((r) => <option key={r}>{r}</option>)}
          <option value="__other">Other…</option>
        </Select>
        {!REASONS[mode].includes(reason) && <Input className="mt-2" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Write the reason" />}
      </Field>
      <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200">
        <span className="text-slate-500">Stock after</span>
        <span className={cx('font-semibold tabular-nums', after < 0 ? 'text-rose-600' : 'text-slate-900')}>{v.stock_qty} → {after}</span>
      </div>
    </Modal>
  );
}
