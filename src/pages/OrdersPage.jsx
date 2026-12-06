import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { Badge, Button, Card, ConfirmDelete, Empty, ErrorState, Icon, Loading, PageHeader, SearchInput, Select, Table, Tabs, Td, Th, cx, useToast } from '../components/ui.jsx';
import { METHOD, STATUS, minutesSince, paymentStatusLabel, phone, rs, time, date } from '../lib/format.js';
import { useQuery } from '../lib/hooks.js';

const TAB_ORDER = ['active', 'payment_pending', 'confirmed', 'packing', 'out_for_delivery', 'delivered', 'cancelled', 'all'];
const TAB_LABEL = { active: 'Active', all: 'All' };

export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const status = params.get('status') || 'active';
  const area = params.get('area') || '';
  const payment = params.get('payment') || '';
  const slot = params.get('slot') || '';
  const page = Number(params.get('page') || 1);
  const [q, setQ] = useState(params.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(q);
  const [freshIds, setFreshIds] = useState(new Set());
  const [deleting, setDeleting] = useState(null); // order waiting for delete confirmation
  const toast = useToast();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };
  useEffect(() => {
    if ((params.get('q') || '') !== debouncedQ) set({ q: debouncedQ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ]);

  const { data, error, loading, reload } = useQuery(
    () => api.get('/admin/orders', { status, area, payment, slot, q: debouncedQ, page }),
    [status, area, payment, slot, debouncedQ, page],
    { interval: 20000 },
  );
  const areas = useQuery(() => api.get('/admin/delivery-areas'), []);

  useEffect(() => {
    const onNew = (e) => {
      setFreshIds((s) => new Set([...s, ...e.detail.map((o) => o.id)]));
      reload();
    };
    window.addEventListener('kivo:new-order', onNew);
    return () => window.removeEventListener('kivo:new-order', onNew);
  }, [reload]);

  const tabs = useMemo(
    () => TAB_ORDER.map((s) => ({ value: s, label: TAB_LABEL[s] || STATUS[s].label, count: data?.counts?.[s] ?? 0, alert: s === 'payment_pending' && data?.counts?.[s] > 0 })),
    [data],
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  async function deleteOrder() {
    const o = deleting;
    try {
      await api.del(`/admin/orders/${o.id}`);
      setDeleting(null);
      toast(`${o.order_number} deleted`, 'success');
      reload();
      window.dispatchEvent(new Event('kivo:data-changed'));
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Orders"
        subtitle="Newest first. Express orders are highlighted; the list refreshes every 20 seconds."
        actions={<Button icon="refresh" onClick={reload}>Refresh</Button>}
      />

      <Card>
        <div className="space-y-3 border-b border-slate-100 p-4">
          <Tabs tabs={tabs} value={status} onChange={(v) => set({ status: v === 'active' ? '' : v })} />
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(240px,1.5fr)_1fr_1fr_1fr]">
            <SearchInput value={q} onChange={setQ} placeholder="Order number, name or phone" />
            <Select value={area} onChange={(e) => set({ area: e.target.value })} aria-label="Area">
              <option value="">All areas</option>
              {areas.data?.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
            <Select value={payment} onChange={(e) => set({ payment: e.target.value })} aria-label="Payment method">
              <option value="">All payment methods</option>
              <option value="cod">Cash on delivery</option>
              <option value="wallet">JazzCash / EasyPaisa</option>
              <option value="raast">Raast / IBFT</option>
            </Select>
            <Select value={slot} onChange={(e) => set({ slot: e.target.value })} aria-label="Delivery slot">
              <option value="">All slots</option>
              <option value="express">Express (30 min)</option>
              <option value="evening">Evening (6–9 PM)</option>
            </Select>
          </div>
        </div>

        {error && !data ? (
          <div className="p-4"><ErrorState error={error} onRetry={reload} /></div>
        ) : loading && !data ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <Empty icon="orders" title="No orders here">{debouncedQ || area || payment || slot ? 'Try clearing the search or filters.' : 'New orders from the storefront will appear here.'}</Empty>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Order</Th>
                  <Th>Customer</Th>
                  <Th>Area</Th>
                  <Th>Slot</Th>
                  <Th align="right">Total</Th>
                  <Th>Payment</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody className={cx(loading && 'opacity-60 transition-opacity')}>
                {data.items.map((o) => {
                  const pay = paymentStatusLabel(o.payment);
                  const st = STATUS[o.status];
                  const express = o.delivery_slot === 'express';
                  const open = !['delivered', 'cancelled'].includes(o.status);
                  const age = minutesSince(o.created_at);
                  const late = express && open && age > 30;
                  return (
                    <tr
                      key={o.id}
                      onClick={() => navigate(`/orders/${o.id}`)}
                      className={cx('cursor-pointer transition-colors hover:bg-slate-50', express && open && 'bg-orange-50/40 hover:bg-orange-50/70', freshIds.has(o.id) && 'animate-[pulse_1.2s_ease-in-out_3]')}
                    >
                      <Td className={cx(express && open && 'border-l-[3px] border-l-orange-400')}>
                        <div className="font-medium text-slate-900">{o.order_number}</div>
                        <div className="text-xs text-slate-500">{age < 24 * 60 ? time(o.created_at) : date(o.created_at)} · {o.item_count} items</div>
                      </Td>
                      <Td>
                        <div className="font-medium text-slate-800">{o.customer_name}</div>
                        <div className="text-xs text-slate-500 tabular-nums">{phone(o.customer_phone)}</div>
                      </Td>
                      <Td className="max-w-40 truncate text-slate-600">{o.area_name}</Td>
                      <Td>
                        {express ? (
                          <span className={cx('inline-flex items-center gap-1 text-xs font-semibold', late ? 'text-rose-600' : 'text-orange-600')}>
                            <Icon name="bolt" className="size-3.5" />
                            Express{open && <span className="font-normal tabular-nums">· {late ? `${age - 30} min late` : `${30 - age} min left`}</span>}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-600"><Icon name="moon" className="size-3.5" /> Evening</span>
                        )}
                      </Td>
                      <Td align="right" className="font-medium text-slate-900">{rs(o.total)}</Td>
                      <Td>
                        <div className="text-xs text-slate-600">{o.payment.method === 'wallet' ? o.payment.wallet_provider || 'Wallet' : METHOD[o.payment.method]}</div>
                        <Badge tone={pay.tone} className="mt-0.5">{pay.label}</Badge>
                      </Td>
                      <Td>
                        <Badge tone={st.tone} dot>{st.label}</Badge>
                      </Td>
                      <Td>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setDeleting(o); }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete order"
                            aria-label={`Delete ${o.order_number}`}
                          >
                            <Icon name="trash" />
                          </button>
                          <Icon name="chevronRight" className="size-4 text-slate-300" />
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <div className="flex items-center justify-between px-4 py-3 text-sm text-slate-500">
              <span>{data.total} orders</span>
              {pages > 1 && (
                <div className="flex items-center gap-2">
                  <Button size="sm" icon="chevronLeft" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>Prev</Button>
                  <span className="tabular-nums">Page {page} of {pages}</span>
                  <Button size="sm" disabled={page >= pages} onClick={() => set({ page: String(page + 1) })}>Next <Icon name="chevronRight" /></Button>
                </div>
              )}
            </div>
          </>
        )}
      </Card>
      <ConfirmDelete open={!!deleting} title={`Delete ${deleting?.order_number}?`} onConfirm={deleteOrder} onClose={() => setDeleting(null)}>
        This removes the order from {deleting?.customer_name} and its payment record.
        {deleting && deleting.status !== 'delivered' && deleting.status !== 'cancelled' && ' The stock it was holding goes back on the shelf.'}
      </ConfirmDelete>
    </>
  );
}
