import { useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { Badge, Button, Card, ConfirmDelete, Empty, ErrorState, Field, Icon, Input, Loading, Modal, PageHeader, SearchInput, Select, Table, Td, Textarea, Th, Toggle, cx, useToast } from '../components/ui.jsx';
import { rs } from '../lib/format.js';
import { useAction, useQuery } from '../lib/hooks.js';

export default function ProductsPage() {
  const toast = useToast();
  const [act, pending] = useAction(toast);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [show, setShow] = useState('active');
  const products = useQuery(() => api.get('/admin/products'), []);
  const categories = useQuery(() => api.get('/admin/categories'), []);
  const settings = useQuery(() => api.get('/admin/settings'), []);
  const [editing, setEditing] = useState(null); // product | 'new'
  const [bulkOpen, setBulkOpen] = useState(false);
  const [deleting, setDeleting] = useState(null); // product waiting for delete confirmation

  async function deleteProduct() {
    const p = deleting;
    try {
      await api.del(`/admin/products/${p.id}`);
      products.setData((all) => all.filter((x) => x.id !== p.id));
      setDeleting(null);
      toast(`${p.name} deleted`, 'success');
      window.dispatchEvent(new Event('kivo:data-changed'));
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  const list = useMemo(() => {
    const needle = q.toLowerCase();
    return (products.data || []).filter((p) =>
      (!cat || p.category_id === cat) &&
      (show === 'all' || (show === 'active' ? p.is_active : !p.is_active)) &&
      (!needle || `${p.name} ${p.brand} ${p.variants.map((v) => v.sku).join(' ')}`.toLowerCase().includes(needle)));
  }, [products.data, q, cat, show]);

  const toggleActive = (p) =>
    act(`active:${p.id}`, async () => {
      const updated = await api.patch(`/admin/products/${p.id}`, { is_active: !p.is_active });
      products.setData((all) => all.map((x) => (x.id === p.id ? updated : x)));
    }, p.is_active ? `${p.name} hidden from the store` : `${p.name} is live`);

  const low = settings.data?.low_stock_threshold ?? 10;

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={products.data ? `${products.data.filter((p) => p.is_active).length} live products · ${products.data.reduce((s, p) => s + p.variants.length, 0)} variants` : undefined}
        actions={<>
          <Button icon="upload" onClick={() => setBulkOpen(true)}>Bulk price update</Button>
          <Button variant="primary" icon="plus" onClick={() => setEditing('new')}>Add product</Button>
        </>}
      />
      <Card>
        <div className="grid gap-2 border-b border-slate-100 p-4 sm:grid-cols-[1fr_220px_160px]">
          <SearchInput value={q} onChange={setQ} placeholder="Name, brand or SKU" />
          <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select value={show} onChange={(e) => setShow(e.target.value)} aria-label="Visibility">
            <option value="active">Live only</option>
            <option value="inactive">Hidden only</option>
            <option value="all">All</option>
          </Select>
        </div>
        {products.error && !products.data ? <div className="p-4"><ErrorState error={products.error} onRetry={products.reload} /></div> : !products.data ? <Loading /> : list.length === 0 ? <Empty icon="products" title="No products match" /> : (
          <Table>
            <thead>
              <tr><Th>Product</Th><Th>Category</Th><Th>Variants</Th><Th align="right">Price</Th><Th align="right">Stock</Th><Th>Live</Th><Th /></tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={cx('hover:bg-slate-50', !p.is_active && 'opacity-60')}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <img src={p.image_url} alt="" className="size-11 shrink-0 rounded-lg bg-slate-100 object-cover ring-1 ring-slate-200" loading="lazy" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{p.name}</p>
                        <p className="text-xs text-slate-500">{p.brand}{p.badge && <> · <span className="text-emerald-700">{p.badge}</span></>}</p>
                      </div>
                    </div>
                  </Td>
                  <Td className="text-slate-600">{p.category_name}</Td>
                  <Td>
                    <div className="flex max-w-64 flex-wrap gap-1">
                      {p.variants.filter((v) => v.is_active).map((v) => (
                        <span key={v.id} className={cx('rounded px-1.5 py-0.5 text-[11px] ring-1 ring-inset', v.stock_qty === 0 ? 'bg-rose-50 text-rose-700 ring-rose-200' : v.stock_qty <= low ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-slate-50 text-slate-600 ring-slate-200')}>{v.label.split(' ').slice(0, 2).join(' ')}</span>
                      ))}
                    </div>
                  </Td>
                  <Td align="right" className="whitespace-nowrap text-slate-800">{p.price_min === p.price_max ? rs(p.price_min) : `${rs(p.price_min)} – ${p.price_max.toLocaleString('en-US')}`}</Td>
                  <Td align="right">
                    <span className="font-medium text-slate-900">{p.total_stock}</span>
                    {p.low_stock_variants > 0 && <Badge tone="amber" className="ml-2">{p.low_stock_variants} low</Badge>}
                  </Td>
                  <Td><Toggle checked={p.is_active} disabled={pending === `active:${p.id}`} onChange={() => toggleActive(p)} label={`Show ${p.name} in store`} /></Td>
                  <Td align="right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" icon="edit" onClick={() => setEditing(p)}>Edit</Button>
                      <Button size="sm" variant="ghost" icon="trash" className="text-rose-600 hover:bg-rose-50" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`} title="Delete product" />
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {editing && (
        <ProductEditor
          product={editing === 'new' ? null : editing}
          categories={categories.data || []}
          onClose={() => setEditing(null)}
          onSaved={(p) => {
            products.setData((all) => (all.some((x) => x.id === p.id) ? all.map((x) => (x.id === p.id ? p : x)) : [p, ...all]));
            setEditing(null);
            window.dispatchEvent(new Event('kivo:data-changed'));
          }}
        />
      )}
      <ConfirmDelete open={!!deleting} title={`Delete ${deleting?.name}?`} onConfirm={deleteProduct} onClose={() => setDeleting(null)}>
        This removes the product, its {deleting?.variants.length || 0} {deleting?.variants.length === 1 ? 'variant' : 'variants'}, their stock history and its images.
        Past orders keep their own copy. To only hide it from the store, turn off <b>Live</b> instead.
      </ConfirmDelete>
      {bulkOpen && <BulkPrice onClose={() => setBulkOpen(false)} onDone={() => { products.reload(); setBulkOpen(false); }} products={products.data || []} />}
    </>
  );
}

const blankVariant = () => ({ key: Math.random(), id: null, label: '', sku: '', price: '', old_price: '', stock_qty: 0, is_active: true });

function ProductEditor({ product, categories, onClose, onSaved }) {
  const toast = useToast();
  const isNew = !product;
  const [f, setF] = useState(() => ({
    name: product?.name || '', brand: product?.brand || '', category_id: product?.category_id || categories[0]?.id || '',
    badge: product?.badge || '', description: product?.description || '', origin: product?.origin || '', shelf_life: product?.shelf_life || '',
    image_url: product?.image_url || '', images: product?.images || [], default_variant_index: product?.default_variant_index ?? 0,
  }));
  const [variants, setVariants] = useState(() => (product?.variants || []).map((v) => ({ ...v, key: v.id })).concat(isNew ? [blankVariant()] : []));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  // Remember what a failed save already created, so "Save" again updates it instead of duplicating it
  const savedIdRef = useRef(product?.id ?? null);
  const createdRef = useRef({});

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setV = (key, k, val) => setVariants((vs) => vs.map((v) => (v.key === key ? { ...v, [k]: val } : v)));

  async function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { url } = await api.post('/admin/uploads', fd);
      setF((x) => ({ ...x, image_url: x.image_url || url, images: [...x.images, { id: Date.now(), url, sort_order: x.images.length }] }));
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function save() {
    if (!f.name.trim()) return toast('Product name is required', 'error');
    const live = variants.filter((v) => v.label || v.sku || v.price);
    if (!live.length) return toast('Add at least one variant', 'error');
    for (const v of live) if (!v.label.trim() || !v.sku.trim() || !(Number(v.price) > 0)) return toast('Every variant needs a label, SKU and price', 'error');
    setSaving(true);
    try {
      const body = { ...f, image_url: f.image_url || f.images[0]?.url || '' };
      const p = savedIdRef.current ? await api.patch(`/admin/products/${savedIdRef.current}`, body) : await api.post('/admin/products', body);
      savedIdRef.current = p.id;
      for (const v of live) {
        const payload = { label: v.label, sku: v.sku, price: Number(v.price), old_price: v.old_price === '' || v.old_price === null ? null : Number(v.old_price), is_active: v.is_active };
        const existing = v.id ? product.variants.find((x) => x.id === v.id) : createdRef.current[v.key];
        if (existing) {
          if (Object.keys(payload).some((k) => payload[k] !== existing[k])) {
            const updated = await api.patch(`/admin/variants/${existing.id}`, payload);
            if (!v.id) createdRef.current[v.key] = updated;
          }
        } else {
          createdRef.current[v.key] = await api.post(`/admin/products/${p.id}/variants`, { ...payload, stock_qty: Number(v.stock_qty) || 0 });
        }
      }
      onSaved(await api.get(`/admin/products/${p.id}`));
      toast(isNew ? 'Product added' : 'Product saved', 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open size="lg" onClose={onClose} title={isNew ? 'Add product' : `Edit ${product.name}`} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={saving} disabled={uploading} onClick={save}>{uploading ? 'Uploading image…' : isNew ? 'Add product' : 'Save changes'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2"><Input value={f.name} onChange={set('name')} placeholder="Meezan Canola Cooking Oil" /></Field>
        <Field label="Brand"><Input value={f.brand} onChange={set('brand')} /></Field>
        <Field label="Category">
          <Select value={f.category_id} onChange={set('category_id')}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </Field>
        <Field label="Badge" hint="Short label on the card, e.g. Best Seller"><Input value={f.badge} onChange={set('badge')} /></Field>
        <Field label="Shelf life"><Input value={f.shelf_life} onChange={set('shelf_life')} /></Field>
        <Field label="Origin" className="sm:col-span-2"><Input value={f.origin} onChange={set('origin')} /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea value={f.description} onChange={set('description')} rows={3} /></Field>
      </div>

      <div className="mt-5">
        <p className="mb-2 text-[13px] font-medium text-slate-700">Images <span className="font-normal text-slate-500">· the starred one is the main image</span></p>
        <div className="flex flex-wrap gap-2">
          {f.images.map((img) => (
            <div key={img.id} className={cx('group relative size-20 overflow-hidden rounded-lg ring-2', f.image_url === img.url ? 'ring-emerald-500' : 'ring-slate-200')}>
              <img src={img.url} alt="" className="size-full object-cover" />
              <div className="absolute inset-0 flex items-start justify-between bg-slate-900/0 p-1 opacity-0 transition group-hover:bg-slate-900/30 group-hover:opacity-100">
                <button type="button" title="Make main image" className="rounded bg-white/90 px-1 text-xs" onClick={() => setF((x) => ({ ...x, image_url: img.url }))}>★</button>
                <button type="button" title="Remove" className="rounded bg-white/90 p-0.5" onClick={() => setF((x) => ({ ...x, images: x.images.filter((i) => i.id !== img.id), image_url: x.image_url === img.url ? x.images.find((i) => i.id !== img.id)?.url || '' : x.image_url }))}><Icon name="x" className="size-3" /></button>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="grid size-20 place-items-center rounded-lg border-2 border-dashed border-slate-300 text-slate-400 hover:border-emerald-400 hover:text-emerald-600">
            {uploading ? <span className="text-xs">Uploading…</span> : <Icon name="upload" className="size-5" />}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={upload} />
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[13px] font-medium text-slate-700">Variants <span className="font-normal text-slate-500">· each one is a cart item with its own SKU, price and stock</span></p>
          <Button size="sm" icon="plus" onClick={() => setVariants((vs) => [...vs, blankVariant()])}>Add variant</Button>
        </div>
        <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr><th className="px-2 py-2 text-left font-medium">Default</th><th className="px-2 py-2 text-left font-medium">Label</th><th className="px-2 py-2 text-left font-medium">SKU</th><th className="px-2 py-2 text-left font-medium">Price</th><th className="px-2 py-2 text-left font-medium">Was</th><th className="px-2 py-2 text-left font-medium">{isNew ? 'Stock' : 'Stock'}</th><th className="px-2 py-2 text-left font-medium">Live</th></tr>
            </thead>
            <tbody>
              {variants.map((v, i) => (
                <tr key={v.key} className="border-t border-slate-100">
                  <td className="px-2 py-1.5 text-center"><input type="radio" name="default-variant" checked={Number(f.default_variant_index) === i} onChange={() => setF((x) => ({ ...x, default_variant_index: i }))} className="accent-emerald-600" aria-label="Default variant" /></td>
                  <td className="px-1 py-1.5"><Input value={v.label} onChange={(e) => setV(v.key, 'label', e.target.value)} placeholder="5 Ltr Jerry Can" className="min-w-36" /></td>
                  <td className="px-1 py-1.5"><Input value={v.sku} onChange={(e) => setV(v.key, 'sku', e.target.value.toUpperCase())} placeholder="MZN-CAN-5L" className="min-w-32 font-mono text-xs" /></td>
                  <td className="px-1 py-1.5"><Input type="number" min="1" value={v.price} onChange={(e) => setV(v.key, 'price', e.target.value)} className="w-24" /></td>
                  <td className="px-1 py-1.5"><Input type="number" min="0" value={v.old_price ?? ''} onChange={(e) => setV(v.key, 'old_price', e.target.value)} className="w-24" /></td>
                  <td className="px-1 py-1.5">{v.id ? <span className="px-2 text-slate-600 tabular-nums" title="Change stock on the Stock screen">{v.stock_qty}</span> : <Input type="number" min="0" value={v.stock_qty} onChange={(e) => setV(v.key, 'stock_qty', e.target.value)} className="w-20" />}</td>
                  <td className="px-2 py-1.5">
                    {v.id ? <Toggle checked={v.is_active} onChange={(val) => setV(v.key, 'is_active', val)} label="Variant live" /> : (
                      <button type="button" className="rounded p-1 text-slate-400 hover:text-rose-600" onClick={() => setVariants((vs) => vs.filter((x) => x.key !== v.key))} aria-label="Remove row"><Icon name="x" /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!isNew && <p className="mt-2 text-xs text-slate-500">Stock is changed on the Stock screen so every change has a reason.</p>}
      </div>
    </Modal>
  );
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const head = lines[0].toLowerCase().split(',').map((s) => s.trim());
  const hasHeader = head.includes('sku');
  const idx = hasHeader ? { sku: head.indexOf('sku'), price: head.indexOf('price'), old_price: head.indexOf('old_price') } : { sku: 0, price: 1, old_price: 2 };
  return lines.slice(hasHeader ? 1 : 0).map((l) => {
    const c = l.split(',').map((s) => s.trim().replace(/^"|"$/g, ''));
    return { sku: c[idx.sku], price: c[idx.price], old_price: idx.old_price >= 0 ? c[idx.old_price] ?? '' : '' };
  });
}

function BulkPrice({ onClose, onDone, products }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const bySku = useMemo(() => {
    const m = {};
    for (const p of products) for (const v of p.variants) m[v.sku] = { ...v, product: p.name };
    return m;
  }, [products]);
  const rows = useMemo(() => parseCsv(text), [text]);
  const preview = rows.map((r) => {
    const v = bySku[String(r.sku || '').toUpperCase()];
    const price = Math.round(Number(r.price));
    return { ...r, v, price, error: !v ? 'SKU not found' : !(price > 0) ? 'Bad price' : null };
  });
  const valid = preview.filter((r) => !r.error);

  const downloadTemplate = () => {
    const csv = ['sku,product,variant,price,old_price', ...products.flatMap((p) => p.variants.map((v) => `${v.sku},"${p.name}","${v.label}",${v.price},${v.old_price ?? ''}`))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'kivo-prices.csv';
    a.click();
  };

  async function apply() {
    setBusy(true);
    try {
      const res = await api.post('/admin/variants/bulk-price', { rows: valid.map(({ sku, price, old_price }) => ({ sku, price, old_price })) });
      toast(`${res.updated} prices updated`, 'success');
      onDone();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open size="lg" onClose={onClose} title="Bulk price update" subtitle="Upload a CSV with sku, price and optional old_price columns." footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!valid.length} loading={busy} onClick={apply}>Update {valid.length} prices</Button></>}>
      <div className="flex flex-wrap gap-2">
        <Button icon="upload" onClick={() => fileRef.current?.click()}>Choose CSV</Button>
        <Button variant="ghost" onClick={downloadTemplate}>Download current prices</Button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); e.target.value = ''; }} />
      </div>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={'sku,price,old_price\nMZN-CAN-5L,2650,2900'} className="mt-3 font-mono text-xs" rows={5} />
      {preview.length > 0 && (
        <div className="mt-3 max-h-72 overflow-auto rounded-lg ring-1 ring-slate-200">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500"><tr><th className="px-3 py-2 text-left font-medium">SKU</th><th className="px-3 py-2 text-left font-medium">Product</th><th className="px-3 py-2 text-right font-medium">Now</th><th className="px-3 py-2 text-right font-medium">New</th><th className="px-3 py-2 text-right font-medium">Change</th></tr></thead>
            <tbody>
              {preview.map((r, i) => (
                <tr key={i} className="border-t border-slate-100">
                  <td className="px-3 py-1.5 font-mono text-xs">{r.sku}</td>
                  <td className="px-3 py-1.5 text-slate-600">{r.v ? `${r.v.product} · ${r.v.label}` : <span className="text-rose-600">{r.error}</span>}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{r.v ? rs(r.v.price) : '—'}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{r.error === 'Bad price' ? <span className="text-rose-600">{r.price || 'invalid'}</span> : rs(r.price)}</td>
                  <td className={cx('px-3 py-1.5 text-right text-xs tabular-nums', r.v && r.price > r.v.price ? 'text-rose-600' : 'text-emerald-700')}>
                    {r.v && !r.error ? (r.price === r.v.price ? '—' : `${r.price > r.v.price ? '+' : ''}${(((r.price - r.v.price) / r.v.price) * 100).toFixed(1)}%`) : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
