import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { Badge, Button, Card, Empty, ErrorState, Icon, Loading, PageHeader, Select, Tabs, cx, useToast } from '../components/ui.jsx';
import { ago, dateTime, phone, telLink, waLink } from '../lib/format.js';
import { useAction, useQuery } from '../lib/hooks.js';

const TOPICS = ['Order & Delivery Support', 'Missing / Damaged Item Replacement', 'Bulk / Wholesale Rashan Inquiry', 'Payment / JazzCash / EasyPaisa Issue', 'Brand / Distributor Partnership'];
const TOPIC_TONE = { 'Missing / Damaged Item Replacement': 'rose', 'Payment / JazzCash / EasyPaisa Issue': 'amber', 'Bulk / Wholesale Rashan Inquiry': 'emerald', 'Brand / Distributor Partnership': 'violet', 'Order & Delivery Support': 'sky' };

export default function MessagesPage() {
  const toast = useToast();
  const [act, pending] = useAction(toast);
  const [status, setStatus] = useState('new');
  const [topic, setTopic] = useState('');
  const all = useQuery(() => api.get('/admin/contact-messages'), [], { interval: 30000 });

  const list = (all.data || []).filter((m) => (status === 'all' || m.status === status) && (!topic || m.topic === topic));
  const counts = { new: all.data?.filter((m) => m.status === 'new').length ?? 0, handled: all.data?.filter((m) => m.status === 'handled').length ?? 0, all: all.data?.length ?? 0 };

  const mark = (m, s) => act(m.id, async () => {
    const u = await api.patch(`/admin/contact-messages/${m.id}`, { status: s });
    all.setData((d) => d.map((x) => (x.id === u.id ? { ...x, ...u } : x)));
    window.dispatchEvent(new Event('kivo:data-changed'));
  }, s === 'handled' ? 'Marked handled' : 'Moved back to inbox');

  return (
    <>
      <PageHeader title="Messages" subtitle="From the storefront contact form. Damaged-item reports must be answered within 2 hours." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={status} onChange={setStatus} tabs={[{ value: 'new', label: 'Unhandled', count: counts.new, alert: counts.new > 0 }, { value: 'handled', label: 'Handled', count: counts.handled }, { value: 'all', label: 'All', count: counts.all }]} />
        <Select value={topic} onChange={(e) => setTopic(e.target.value)} className="w-auto min-w-60" aria-label="Topic">
          <option value="">All topics</option>
          {TOPICS.map((t) => <option key={t}>{t}</option>)}
        </Select>
      </div>
      {all.error && !all.data ? <ErrorState error={all.error} onRetry={all.reload} /> : !all.data ? <Loading /> : list.length === 0 ? <Card><Empty icon="messages" title={status === 'new' ? 'Inbox zero' : 'No messages'}>{status === 'new' ? 'Every message has been handled.' : null}</Empty></Card> : (
        <div className="space-y-3">
          {list.map((m) => {
            const urgent = m.status === 'new' && m.topic.startsWith('Missing') && (Date.now() - new Date(m.created_at).getTime()) / 3600000 < 2;
            return (
              <Card key={m.id} className={cx('p-5', m.status === 'handled' && 'bg-slate-50/60', urgent && 'ring-2 ring-rose-300')}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{m.name}</p>
                      <span className="text-sm text-slate-500 tabular-nums">{phone(m.phone)}</span>
                      <Badge tone={TOPIC_TONE[m.topic]}>{m.topic}</Badge>
                      {urgent && <Badge tone="rose" dot>Within 2-hour window</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500" title={dateTime(m.created_at)}>{ago(m.created_at)}{m.handled_by && ` · handled by ${m.handled_by}`}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {m.order_id && <Link to={`/orders/${m.order_id}`} className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">{m.order_number} <Icon name="chevronRight" className="size-3.5" /></Link>}
                    {!m.order_id && m.order_number && <span className="inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] text-slate-500 ring-1 ring-slate-200" title="No order with this number">{m.order_number} ?</span>}
                    <a href={telLink(m.phone)} className="grid size-8 place-items-center rounded-lg text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50" aria-label="Call"><Icon name="phone" className="size-3.5" /></a>
                    <a href={waLink(m.phone, `Assalam o Alaikum ${m.name.split(' ')[0]}, this is Kivo Basket replying to your message.`)} target="_blank" rel="noreferrer" className="grid size-8 place-items-center rounded-lg text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50" aria-label="WhatsApp"><Icon name="whatsapp" className="size-3.5" /></a>
                    {m.status === 'new'
                      ? <Button size="sm" variant="primary" icon="check" loading={pending === m.id} onClick={() => mark(m, 'handled')}>Mark handled</Button>
                      : <Button size="sm" variant="ghost" loading={pending === m.id} onClick={() => mark(m, 'new')}>Reopen</Button>}
                  </div>
                </div>
                <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line text-slate-700">{m.message}</p>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
