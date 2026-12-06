import { useState } from 'react';
import { api } from '../api/client.js';
import { Badge, Button, Card, CardHeader, ConfirmDelete, ErrorState, Field, Icon, Input, Loading, Modal, PageHeader, Select, Toggle, cx, useToast } from '../components/ui.jsx';
import { rs } from '../lib/format.js';
import { useAction, useQuery } from '../lib/hooks.js';

export default function CatalogPage() {
  const toast = useToast();
  const [act, pending] = useAction(toast);
  const cats = useQuery(() => api.get('/admin/categories'), []);
  const bundles = useQuery(() => api.get('/admin/bundles'), []);
  const variants = useQuery(() => api.get('/admin/variants'), []);
  const [editCat, setEditCat] = useState(null);
  const [editBundle, setEditBundle] = useState(null);
  const [deletingCat, setDeletingCat] = useState(null); // category waiting for delete confirmation

  async function deleteCategory() {
    const c = deletingCat;
    try {
      await api.del(`/admin/categories/${c.id}`);
      cats.setData((all) => all.filter((x) => x.id !== c.id));
      setDeletingCat(null);
      toast(`${c.name} deleted`, 'success');
      window.dispatchEvent(new Event('kivo:data-changed'));
    } catch (err) {
      // e.g. "Oils still has 3 products. Move them to another category or delete them first."
      toast(err.message, 'error');
      setDeletingCat(null);
    }
  }

  const patchCat = (c, body, msg) => act(`cat:${c.id}`, async () => { await api.patch(`/admin/categories/${c.id}`, body); await cats.reload(); }, msg);
  const patchBundle = (b, body, msg) => act(`bundle:${b.id}`, async () => { const u = await api.patch(`/admin/bundles/${b.id}`, body); bundles.setData((all) => all.map((x) => (x.id === u.id ? u : x))); }, msg);

  return (
    <>
      <PageHeader title="Categories & bundles" subtitle="Category order is the order shoppers see on the home page." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="self-start">
          <CardHeader title="Categories" action={<Button size="sm" icon="plus" onClick={() => setEditCat('new')}>Add</Button>} />
          {cats.error && !cats.data ? <div className="p-4"><ErrorState error={cats.error} onRetry={cats.reload} /></div> : !cats.data ? <Loading /> : (
            <ul className="divide-y divide-slate-100">
              {cats.data.map((c, i) => (
                <li key={c.id} className={cx('flex items-center gap-3 px-4 py-3', !c.is_active && 'opacity-55')}>
                  <div className="flex flex-col">
                    <button type="button" disabled={i === 0 || !!pending} onClick={() => patchCat(c, { move: 'up' })} className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30" aria-label="Move up"><Icon name="chevronUp" className="size-3.5" /></button>
                    <button type="button" disabled={i === cats.data.length - 1 || !!pending} onClick={() => patchCat(c, { move: 'down' })} className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30" aria-label="Move down"><Icon name="chevronDown" className="size-3.5" /></button>
                  </div>
                  <img src={c.image_url} alt="" className="size-12 rounded-lg bg-slate-100 object-cover ring-1 ring-slate-200" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">{c.name} <span className="font-normal text-slate-500" dir="rtl">{c.name_urdu}</span></p>
                    <p className="truncate text-xs text-slate-500">{c.tagline} · {c.product_count} live products</p>
                  </div>
                  <Toggle checked={c.is_active} disabled={pending === `cat:${c.id}`} onChange={(v) => patchCat(c, { is_active: v }, v ? `${c.name} shown` : `${c.name} hidden`)} label={`Show ${c.name}`} />
                  <Button size="sm" variant="ghost" icon="edit" onClick={() => setEditCat(c)} aria-label={`Edit ${c.name}`} />
                  <Button size="sm" variant="ghost" icon="trash" className="text-rose-600 hover:bg-rose-50" onClick={() => setDeletingCat(c)} aria-label={`Delete ${c.name}`} title="Delete category" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="self-start">
          <CardHeader title="Rashan bundles" subtitle="Linked items take stock off the shelf when a bundle sells" action={<Button size="sm" icon="plus" onClick={() => setEditBundle('new')}>Add</Button>} />
          {!bundles.data ? <Loading /> : (
            <ul className="divide-y divide-slate-100">
              {bundles.data.map((b) => {
                const itemsValue = b.items.reduce((s, i) => s + (i.variant_price || 0) * i.qty, 0);
                const shortItem = b.items.find((i) => i.stock_qty !== null && i.stock_qty < i.qty);
                return (
                  <li key={b.id} className={cx('px-4 py-4', !b.is_active && 'opacity-55')}>
                    <div className="flex items-start gap-3">
                      <img src={b.image_url} alt="" className="size-14 rounded-lg bg-slate-100 object-cover ring-1 ring-slate-200" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-slate-900">{b.name}</p>
                          {b.tag && <Badge tone="emerald">{b.tag}</Badge>}
                          {shortItem && <Badge tone="rose">Can’t fill: {shortItem.sku} short</Badge>}
                        </div>
                        <p className="text-xs text-slate-500">{b.subtitle}</p>
                        <p className="mt-1 text-sm"><b className="font-semibold text-slate-900">{rs(b.price)}</b> {b.old_price && <s className="text-slate-400">{rs(b.old_price)}</s>} <span className="text-xs text-emerald-700">saves {rs(b.savings)}</span>{itemsValue > 0 && <span className="text-xs text-slate-500"> · items sell for {rs(itemsValue)} separately</span>}</p>
                      </div>
                      <Toggle checked={b.is_active} disabled={pending === `bundle:${b.id}`} onChange={(v) => patchBundle(b, { is_active: v }, v ? 'Bundle live' : 'Bundle hidden')} label={`Show ${b.name}`} />
                      <Button size="sm" variant="ghost" icon="edit" onClick={() => setEditBundle(b)} aria-label={`Edit ${b.name}`} />
                    </div>
                    <ul className="mt-2 ml-[68px] grid gap-0.5 text-xs text-slate-600">
                      {b.items.map((i, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <span className={cx('size-1.5 rounded-full', i.variant_id ? 'bg-emerald-500' : 'bg-slate-300')} title={i.variant_id ? `Linked to ${i.sku}` : 'Not linked to a SKU'} />
                          {i.qty > 1 && <b>{i.qty}×</b>} {i.display_text}
                          {i.sku && <span className="font-mono text-[10px] text-slate-400">{i.sku} ({i.stock_qty})</span>}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {editCat && <CategoryModal c={editCat === 'new' ? null : editCat} onClose={() => setEditCat(null)} onSaved={() => { cats.reload(); setEditCat(null); }} />}
      {editBundle && <BundleModal b={editBundle === 'new' ? null : editBundle} variants={variants.data || []} onClose={() => setEditBundle(null)} onSaved={() => { bundles.reload(); setEditBundle(null); }} />}
      <ConfirmDelete open={!!deletingCat} title={`Delete ${deletingCat?.name}?`} onConfirm={deleteCategory} onClose={() => setDeletingCat(null)}>
        This removes the category and its image. A category that still has products (live or hidden) can’t be deleted:
        move them to another category or delete them first. To only hide it from the store, turn its toggle off instead.
      </ConfirmDelete>
    </>
  );
}

function CategoryModal({ c, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ name: c?.name || '', name_urdu: c?.name_urdu || '', tagline: c?.tagline || '', image_url: c?.image_url || '' });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function save() {
    setBusy(true);
    try {
      c ? await api.patch(`/admin/categories/${c.id}`, f) : await api.post('/admin/categories', f);
      toast('Category saved', 'success');
      onSaved();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={c ? `Edit ${c.name}` : 'Add category'} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!f.name.trim() || uploading} onClick={save}>{uploading ? 'Uploading image…' : 'Save'}</Button></>}>
      <div className="grid gap-3">
        <Field label="Name"><Input value={f.name} onChange={set('name')} /></Field>
        <Field label="Name in Urdu"><Input value={f.name_urdu} onChange={set('name_urdu')} dir="rtl" /></Field>
        <Field label="Tagline" hint="Brands shown under the name, e.g. Meezan, Eva, Dalda"><Input value={f.tagline} onChange={set('tagline')} /></Field>
        <ImageField value={f.image_url} onChange={(url) => setF((x) => ({ ...x, image_url: url }))} onBusyChange={setUploading} />
      </div>
    </Modal>
  );
}

function ImageField({ value, onChange, onBusyChange }) {
  const toast = useToast();
  const [busy, setBusyState] = useState(false);
  // Tell the form an upload is running so it can't be saved without the image
  const setBusy = (v) => {
    setBusyState(v);
    onBusyChange?.(v);
  };
  return (
    <Field label="Image">
      <div className="flex items-center gap-3">
        {value ? <img src={value} alt="" className="size-14 rounded-lg object-cover ring-1 ring-slate-200" /> : <div className="size-14 rounded-lg bg-slate-100" />}
        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
          <Icon name="upload" /> {busy ? 'Uploading…' : 'Upload'}
          <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBusy(true);
            try { const fd = new FormData(); fd.append('file', file); onChange((await api.post('/admin/uploads', fd)).url); } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
          }} />
        </label>
      </div>
    </Field>
  );
}

function BundleModal({ b, variants, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ name: b?.name || '', subtitle: b?.subtitle || '', price: b?.price || '', old_price: b?.old_price || '', tag: b?.tag || '', image_url: b?.image_url || '' });
  const [items, setItems] = useState(() => (b?.items || []).map((i) => ({ variant_id: i.variant_id, qty: i.qty, display_text: i.display_text })));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const active = variants.filter((v) => v.is_active);
  const itemsValue = items.reduce((s, i) => s + (variants.find((v) => String(v.id) === String(i.variant_id))?.price || 0) * (Number(i.qty) || 0), 0);

  async function save() {
    setBusy(true);
    try {
      const body = { ...f, price: Math.round(Number(f.price)), old_price: Math.round(Number(f.old_price)) || null, items: items.filter((i) => i.display_text || i.variant_id).map((i) => ({ variant_id: i.variant_id || null, qty: Math.max(1, Number(i.qty) || 1), display_text: i.display_text })) };
      b ? await api.patch(`/admin/bundles/${b.id}`, body) : await api.post('/admin/bundles', body);
      toast('Bundle saved', 'success');
      onSaved();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }

  return (
    <Modal open size="lg" onClose={onClose} title={b ? `Edit ${b.name}` : 'Add bundle'} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!f.name.trim() || !(Number(f.price) > 0) || uploading} onClick={save}>{uploading ? 'Uploading image…' : 'Save'}</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><Input value={f.name} onChange={set('name')} /></Field>
        <Field label="Subtitle"><Input value={f.subtitle} onChange={set('subtitle')} placeholder="Ideal for 4–6 family members" /></Field>
        <Field label="Price" hint={itemsValue ? `Items add up to ${rs(itemsValue)}` : undefined}><Input type="number" prefix="Rs." value={f.price} onChange={set('price')} /></Field>
        <Field label="Was price"><Input type="number" prefix="Rs." value={f.old_price} onChange={set('old_price')} /></Field>
        <Field label="Tag"><Input value={f.tag} onChange={set('tag')} placeholder="Best Value Saver" /></Field>
        <ImageField value={f.image_url} onChange={(url) => setF((x) => ({ ...x, image_url: url }))} onBusyChange={setUploading} />
      </div>
      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[13px] font-medium text-slate-700">Contents</p>
          <Button size="sm" icon="plus" onClick={() => setItems((x) => [...x, { variant_id: '', qty: 1, display_text: '' }])}>Add item</Button>
        </div>
        <div className="space-y-2">
          {items.map((i, idx) => (
            <div key={idx} className="grid grid-cols-[1fr_70px_auto] gap-2 rounded-lg bg-slate-50 p-2 ring-1 ring-slate-200 sm:grid-cols-[1.2fr_1fr_70px_auto]">
              <Input value={i.display_text} onChange={(e) => setItems((x) => x.map((y, j) => (j === idx ? { ...y, display_text: e.target.value } : y)))} placeholder="Text shown to shoppers" className="col-span-3 sm:col-span-1" />
              <Select value={i.variant_id || ''} onChange={(e) => {
                const v = active.find((x) => String(x.id) === e.target.value);
                setItems((x) => x.map((y, j) => (j === idx ? { ...y, variant_id: e.target.value, display_text: y.display_text || (v ? `${v.product_name} — ${v.label}` : '') } : y)));
              }}>
                <option value="">No SKU (no stock deduction)</option>
                {active.map((v) => <option key={v.id} value={v.id}>{v.sku} · {v.label}</option>)}
              </Select>
              <Input type="number" min="1" value={i.qty} onChange={(e) => setItems((x) => x.map((y, j) => (j === idx ? { ...y, qty: e.target.value } : y)))} aria-label="Quantity" />
              <button type="button" onClick={() => setItems((x) => x.filter((_, j) => j !== idx))} className="rounded p-2 text-slate-400 hover:text-rose-600" aria-label="Remove item"><Icon name="x" /></button>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
