import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { Badge, Button, Card, CardHeader, ConfirmDelete, ErrorState, Field, Icon, Loading, Modal, Select, Textarea, cx, useToast } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { METHOD, SLOT, STATUS, dateTime, minutesSince, paymentStatusLabel, phone, rs, telLink, time, waLink } from '../lib/format.js';
import { useAction, useQuery } from '../lib/hooks.js';

const STEPS = ['confirmed', 'packing', 'out_for_delivery', 'delivered'];
const NEXT_ACTION = {
  confirmed: { to: 'packing', label: 'Start packing', icon: 'box' },
  packing: { to: 'out_for_delivery', label: 'Send out for delivery', icon: 'external' },
  out_for_delivery: { to: 'delivered', label: 'Mark delivered', icon: 'check' },
};

export default function OrderDetailPage() {
  const { id } = useParams();
  const { user, can } = useAuth();
  const toast = useToast();
  const [act, pending] = useAction(toast);
  const order = useQuery(() => api.get(`/admin/orders/${id}`), [id], { interval: 30000 });
  const [modal, setModal] = useState(null); // 'cancel' | 'reject'
  const [note, setNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const navigate = useNavigate();

  if (order.error && !order.data) return <ErrorState error={order.error} onRetry={order.reload} />;
  if (!order.data) return <Loading />;
  const o = order.data;
  const p = o.payment;
  const st = STATUS[o.status];
  const isPacker = user.role === 'packer';
  const canManage = can('overview'); // owner + manager
  const closed = ['delivered', 'cancelled'].includes(o.status);
  const express = o.delivery_slot === 'express';
  const age = minutesSince(o.created_at);
  const next = NEXT_ACTION[o.status];
  const packerBlocked = isPacker && next && !['packing', 'out_for_delivery'].includes(next.to);

  const apply = (updated) => {
    order.setData(updated);
    window.dispatchEvent(new Event('kivo:data-changed'));
  };
  const move = (to, n = '') => act(`status:${to}`, async () => apply(await api.patch(`/admin/orders/${o.id}/status`, { status: to, note: n })), `${o.order_number} → ${STATUS[to].label}`);
  const pay = (status, n = '') => act(`pay:${status}`, async () => apply(await api.patch(`/admin/payments/${p.id}`, { status, note: n })), status === 'verified' ? 'Payment verified, order confirmed' : status === 'rejected' ? 'Payment rejected, order cancelled' : 'Cash marked collected');

  const stepIndex = STEPS.indexOf(o.status);

  async function deleteOrder() {
    try {
      await api.del(`/admin/orders/${o.id}`);
      toast(`${o.order_number} deleted`, 'success');
      window.dispatchEvent(new Event('kivo:data-changed'));
      navigate('/orders', { replace: true });
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <>
      <div className="no-print">
        <Link to="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><Icon name="chevronLeft" /> Orders</Link>
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">{o.order_number}</h1>
              <Badge tone={st.tone} dot>{st.label}</Badge>
              {express ? <Badge tone="orange"><Icon name="bolt" className="size-3" /> Express</Badge> : <Badge tone="slate"><Icon name="moon" className="size-3" /> Evening 6–9 PM</Badge>}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Placed {dateTime(o.created_at)}
              {express && !closed && <span className={cx('ml-2 font-medium', age > 30 ? 'text-rose-600' : 'text-orange-600')}>{age > 30 ? `${age - 30} min past the 30-minute promise` : `${30 - age} min left on the 30-minute promise`}</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon="print" onClick={() => window.print()}>Packing slip</Button>
            <Button variant="dangerSoft" icon="trash" onClick={() => setConfirmDelete(true)}>Delete</Button>
            {!closed && !isPacker && o.next_statuses.includes('cancelled') && <Button variant="dangerSoft" onClick={() => { setNote(''); setModal('cancel'); }}>Cancel order</Button>}
            {next && !packerBlocked && (
              <Button
                variant="primary"
                icon={next.icon}
                loading={pending === `status:${next.to}`}
                onClick={() => move(next.to)}
              >
                {next.to === 'delivered' && p.method === 'cod' ? `Delivered · ${rs(o.total)} cash collected` : next.label}
              </Button>
            )}
          </div>
        </div>

        {o.status !== 'cancelled' && (
          <Card className="mb-5 px-5 py-4">
            <ol className="grid grid-cols-4 gap-2">
              {STEPS.map((s, i) => {
                const done = stepIndex >= i;
                const ev = [...o.events].reverse().find((e) => e.status === s);
                return (
                  <li key={s} className="relative">
                    <div className={cx('h-1.5 rounded-full', done ? 'bg-emerald-500' : 'bg-slate-200')} />
                    <p className={cx('mt-2 text-[13px] font-medium', done ? 'text-slate-900' : 'text-slate-400')}>{STATUS[s].label}</p>
                    <p className="text-xs text-slate-500">{ev ? time(ev.created_at) : o.status === 'payment_pending' && i === 0 ? 'after payment check' : '—'}</p>
                  </li>
                );
              })}
            </ol>
          </Card>
        )}
        {o.status === 'cancelled' && (
          <div className="mb-5 flex items-start gap-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-200">
            <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
            <div><b className="font-semibold">Cancelled.</b> {o.cancel_reason}{p.note?.startsWith('Refund') && <span className="block text-rose-700">{p.note}</span>}</div>
          </div>
        )}

        <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
          <div className="space-y-5">
            <Card>
              <CardHeader title={`Items · ${o.items.reduce((s, i) => s + i.qty, 0)}`} subtitle="Prices as charged when the order was placed" />
              <ul className="divide-y divide-slate-100">
                {o.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-4 px-5 py-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-700 tabular-nums">{i.qty}×</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900">{i.name}</p>
                      <p className="text-xs text-slate-500">{i.variant_label} · <span className="font-mono">{i.sku}</span></p>
                    </div>
                    <div className="text-right text-sm tabular-nums">
                      <p className="font-medium text-slate-900">{rs(i.line_total)}</p>
                      {i.qty > 1 && <p className="text-xs text-slate-500">{rs(i.unit_price)} each</p>}
                    </div>
                  </li>
                ))}
              </ul>
              <dl className="space-y-1.5 border-t border-slate-100 bg-slate-50/50 px-5 py-4 text-sm">
                <Row k="Subtotal" v={rs(o.subtotal)} />
                {o.discount > 0 && <Row k={`Discount${o.promo_code ? ` · ${o.promo_code}` : ''}`} v={`− ${rs(o.discount)}`} className="text-emerald-700" />}
                <Row k="Delivery fee" v={o.delivery_fee ? rs(o.delivery_fee) : 'Free'} />
                <Row k="Total" v={rs(o.total)} className="pt-1.5 text-base font-semibold text-slate-900" />
              </dl>
            </Card>

            <Card>
              <CardHeader title="Timeline" />
              <ol className="px-5 py-4">
                {[...o.events].reverse().map((e, idx) => (
                  <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {idx < o.events.length - 1 && <span className="absolute top-5 bottom-0 left-[5px] w-px bg-slate-200" />}
                    <span className={cx('mt-1.5 size-[11px] shrink-0 rounded-full ring-2 ring-white', idx === 0 ? 'bg-emerald-500' : 'bg-slate-300')} />
                    <div className="text-sm">
                      <p className="font-medium text-slate-800">{STATUS[e.status]?.label}{e.note && <span className="font-normal text-slate-600"> — {e.note}</span>}</p>
                      <p className="text-xs text-slate-500">{dateTime(e.created_at)} · {e.changed_by}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          </div>

          <div className="space-y-5">
            <Card>
              <CardHeader title="Customer" subtitle={o.customer_previous_orders ? `${o.customer_previous_orders} earlier orders` : 'First order'} />
              <div className="space-y-3 px-5 py-4 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{o.customer_name}</p>
                  <p className="text-slate-600 tabular-nums">{phone(o.customer_phone)}</p>
                  {o.customer_email && <a href={`mailto:${o.customer_email}`} className="text-[13px] text-emerald-700 hover:underline break-all">{o.customer_email}</a>}
                </div>
                <div className="flex gap-2">
                  <a href={telLink(o.customer_phone)} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-[13px] font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"><Icon name="phone" className="size-3.5" /> Call</a>
                  <a href={waLink(o.customer_phone, `Assalam o Alaikum ${o.customer_name.split(' ')[0]}, this is Kivo Basket about your order ${o.order_number}.`)} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 text-[13px] font-medium text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"><Icon name="whatsapp" className="size-3.5" /> WhatsApp</a>
                </div>
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Deliver to</p>
                  <p className="mt-1 text-slate-800">{o.address_line}</p>
                  {o.landmark && <p className="text-slate-600">Near {o.landmark}</p>}
                  <p className="text-slate-600">{o.area_name}, {o.city_name}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                  <div>
                    <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Slot</p>
                    <p className="mt-1 text-slate-800">{SLOT[o.delivery_slot]}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Rider instruction</p>
                    <p className="mt-1 text-slate-800">{o.rider_instruction}</p>
                  </div>
                </div>
                {o.delivery_note && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900 ring-1 ring-amber-200">“{o.delivery_note}”</p>}
              </div>
            </Card>

            <Card className={cx(p.method !== 'cod' && p.status === 'pending' && 'ring-2 ring-amber-300')}>
              <CardHeader
                title="Payment"
                action={<Badge tone={paymentStatusLabel(p).tone}>{paymentStatusLabel(p).label}</Badge>}
              />
              <div className="space-y-3 px-5 py-4 text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-8 place-items-center rounded-lg bg-slate-100 text-slate-600"><Icon name={p.method === 'cod' ? 'cash' : p.method === 'wallet' ? 'wallet' : 'bank'} /></span>
                  <div>
                    <p className="font-medium text-slate-900">{p.method === 'wallet' ? p.wallet_provider || 'Mobile wallet' : METHOD[p.method]}</p>
                    <p className="text-xs text-slate-500">Amount {rs(p.amount)}</p>
                  </div>
                </div>
                {p.method !== 'cod' && (
                  <dl className="space-y-2 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
                    {p.wallet_number && <Row k="Customer wallet" v={phone(p.wallet_number)} mono />}
                    <Row k={p.method === 'wallet' ? 'Transaction ID' : 'IBFT reference'} v={p.transaction_ref || '—'} mono copy />
                  </dl>
                )}
                {p.verified_by && <p className="text-xs text-slate-500">{p.status === 'rejected' ? 'Rejected' : p.status === 'collected' ? 'Collected' : 'Verified'} by {p.verified_by} · {dateTime(p.verified_at)}{p.note && !p.note.startsWith('Refund') && ` · ${p.note}`}</p>}

                {canManage && p.method !== 'cod' && p.status === 'pending' && o.status !== 'cancelled' && (
                  <>
                    <p className="text-xs text-slate-600">Find this {p.method === 'wallet' ? 'TID' : 'reference'} and {rs(p.amount)} in the {p.method === 'wallet' ? `${p.wallet_provider || 'wallet'} merchant` : 'bank'} statement before verifying.</p>
                    <div className="flex gap-2">
                      <Button variant="primary" icon="check" className="flex-1" loading={pending === 'pay:verified'} onClick={() => pay('verified')}>Verify payment</Button>
                      <Button variant="dangerSoft" onClick={() => { setNote(''); setModal('reject'); }}>Reject</Button>
                    </div>
                  </>
                )}
                {p.method === 'cod' && p.status === 'pending' && !closed && <p className="text-xs text-slate-500">Collect {rs(o.total)} in cash at the door. It is marked collected when the order is delivered.</p>}
              </div>
            </Card>

          </div>
        </div>
      </div>

      <PackingSlip o={o} />

      <Modal
        open={modal === 'cancel'}
        onClose={() => setModal(null)}
        title={`Cancel ${o.order_number}?`}
        subtitle="Reserved stock goes back on the shelf. The customer is not notified automatically."
        footer={<>
          <Button onClick={() => setModal(null)}>Keep order</Button>
          <Button variant="danger" loading={pending === 'status:cancelled'} disabled={!note.trim()} onClick={async () => { await move('cancelled', note); setModal(null); }}>Cancel order</Button>
        </>}
      >
        <Field label="Reason" hint="Shown in the order timeline">
          <Select value={['Customer asked to cancel on call', 'Customer not reachable', 'Duplicate order', 'Item out of stock'].includes(note) ? note : ''} onChange={(e) => setNote(e.target.value)} className="mb-2">
            <option value="">Pick a common reason…</option>
            <option>Customer asked to cancel on call</option>
            <option>Customer not reachable</option>
            <option>Duplicate order</option>
            <option>Item out of stock</option>
          </Select>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Or write the reason" />
        </Field>
        {p.status === 'verified' && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">This order was prepaid ({rs(p.amount)}). Refund the customer by hand.</p>}
      </Modal>

      <Modal
        open={modal === 'reject'}
        onClose={() => setModal(null)}
        title="Reject this payment?"
        subtitle={`The order will be cancelled. TID ${p.transaction_ref || '—'}`}
        footer={<>
          <Button onClick={() => setModal(null)}>Back</Button>
          <Button variant="danger" loading={pending === 'pay:rejected'} disabled={!note.trim()} onClick={async () => { await pay('rejected', note); setModal(null); }}>Reject & cancel order</Button>
        </>}
      >
        <Field label="Why?">
          <Select value={['TID not found in statement', 'Amount does not match', 'TID already used on another order'].includes(note) ? note : ''} onChange={(e) => setNote(e.target.value)} className="mb-2">
            <option value="">Pick a reason…</option>
            <option>TID not found in statement</option>
            <option>Amount does not match</option>
            <option>TID already used on another order</option>
          </Select>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Or write the reason" />
        </Field>
      </Modal>
      <ConfirmDelete open={confirmDelete} title={`Delete ${o.order_number}?`} onConfirm={deleteOrder} onClose={() => setConfirmDelete(false)}>
        This removes the order from {o.customer_name} and its payment record.
        {!closed && ' The stock it was holding goes back on the shelf.'}
        {' '}To keep a record instead, use <b>Cancel order</b>.
      </ConfirmDelete>
    </>
  );
}

function Row({ k, v, className, mono, copy }) {
  const toast = useToast();
  return (
    <div className={cx('flex items-center justify-between gap-3', className)}>
      <dt className="text-slate-500">{k}</dt>
      <dd className={cx('text-right tabular-nums', mono && 'font-mono text-[13px] text-slate-900')}>
        {v}
        {copy && v !== '—' && (
          <button type="button" className="ml-2 text-xs font-sans text-emerald-700 hover:underline" onClick={() => { navigator.clipboard?.writeText(v); toast('Copied'); }}>Copy</button>
        )}
      </dd>
    </div>
  );
}

function PackingSlip({ o }) {
  return (
    <div className="print-only text-[11pt] text-black">
      <div className="flex items-start justify-between border-b-2 border-black pb-2">
        <div>
          <p className="text-[16pt] font-bold">Kivo Basket</p>
          <p className="text-[9pt]">Packing slip</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-[16pt] font-bold">{o.order_number}</p>
          <p className="text-[9pt]">{dateTime(o.created_at)}</p>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-3 text-[10pt]">
        <div>
          <p className="font-bold">{o.customer_name}</p>
          <p>{phone(o.customer_phone)}</p>
          <p>{o.address_line}</p>
          {o.landmark && <p>Near {o.landmark}</p>}
          <p>{o.area_name}, {o.city_name}</p>
        </div>
        <div className="text-right">
          <p className="font-bold">{o.delivery_slot === 'express' ? '⚡ EXPRESS 30 MIN' : 'EVENING 6–9 PM'}</p>
          <p>{o.rider_instruction}</p>
          <p className="mt-1 font-bold">{o.payment.method === 'cod' ? `COLLECT CASH ${rs(o.total)}` : `PREPAID · ${METHOD[o.payment.method]}`}</p>
        </div>
      </div>
      {o.delivery_note && <p className="mt-2 border border-black p-1 text-[10pt]">Note: {o.delivery_note}</p>}
      <table className="mt-3 w-full border-collapse text-[10pt]">
        <thead>
          <tr className="border-b border-black text-left">
            <th className="w-6 py-1">✓</th>
            <th className="py-1">Item</th>
            <th className="py-1">SKU</th>
            <th className="py-1 text-right">Qty</th>
          </tr>
        </thead>
        <tbody>
          {o.items.map((i) => (
            <tr key={i.id} className="border-b border-gray-400">
              <td className="py-1.5">☐</td>
              <td className="py-1.5">{i.name}<br /><span className="text-[9pt]">{i.variant_label}</span></td>
              <td className="py-1.5 font-mono text-[9pt]">{i.sku}</td>
              <td className="py-1.5 text-right text-[12pt] font-bold">{i.qty}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 text-right text-[10pt]">
        <p>Subtotal {rs(o.subtotal)}{o.discount > 0 && ` · Discount −${rs(o.discount)}`} · Delivery {o.delivery_fee ? rs(o.delivery_fee) : 'Free'}</p>
        <p className="text-[13pt] font-bold">Total {rs(o.total)}</p>
      </div>
      <div className="mt-4 flex justify-between text-[9pt]">
        <span>Packed by: ____________</span>
        <span>QC checked: ____________</span>
      </div>
      <p className="mt-3 text-center text-[8pt]">Damaged item? WhatsApp us within 2 hours for a free replacement.</p>
    </div>
  );
}
