import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { Button, Card, CardHeader, ErrorState, Field, Input, Loading, PageHeader, Toggle, useToast } from '../components/ui.jsx';
import { rs } from '../lib/format.js';
import { useQuery } from '../lib/hooks.js';

export default function SettingsPage() {
  const toast = useToast();
  const settings = useQuery(() => api.get('/admin/settings'), []);
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings.data && !f) setF(settings.data);
  }, [settings.data, f]);

  if (settings.error && !settings.data) return <ErrorState error={settings.error} onRetry={settings.reload} />;
  if (!f) return <Loading />;
  const dirty = JSON.stringify(f) !== JSON.stringify(settings.data);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save() {
    setSaving(true);
    try {
      const out = await api.patch('/admin/settings', f);
      settings.setData(out);
      setF(out);
      toast('Settings saved. The storefront picks them up on next load.', 'success');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const sample = 2600;
  const sampleDiscount = Math.round(sample * 0.1);
  const base = f.free_delivery_after_discount ? sample - sampleDiscount : sample;
  const sampleFee = base >= Number(f.free_delivery_threshold) ? 0 : Number(f.delivery_fee);

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="One source for fees, payment accounts and contact details shown in the storefront."
        actions={<>
          {dirty && <Button onClick={() => setF(settings.data)}>Discard</Button>}
          <Button variant="primary" disabled={!dirty} loading={saving} onClick={save}>Save changes</Button>
        </>}
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Delivery" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Delivery fee"><Input type="number" min="0" prefix="Rs." value={f.delivery_fee} onChange={set('delivery_fee')} /></Field>
            <Field label="Free delivery from"><Input type="number" min="0" prefix="Rs." value={f.free_delivery_threshold} onChange={set('free_delivery_threshold')} /></Field>
            <div className="flex items-start justify-between gap-4 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 sm:col-span-2">
              <div>
                <p className="text-sm font-medium text-slate-800">Judge free delivery after the promo discount</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Example: a {rs(sample)} basket with KIVO10 pays {rs(sample - sampleDiscount + sampleFee)} — {sampleFee ? `${rs(sampleFee)} delivery` : 'free delivery'}.
                </p>
              </div>
              <Toggle checked={!!f.free_delivery_after_discount} onChange={(v) => setF((x) => ({ ...x, free_delivery_after_discount: v }))} label="Free delivery after discount" />
            </div>
            <Field label="Low-stock warning at" hint="Variants at or below this count are flagged"><Input type="number" min="0" value={f.low_stock_threshold} onChange={set('low_stock_threshold')} /></Field>
            <Field label="Store hours"><Input value={f.store_hours} onChange={set('store_hours')} /></Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Payment accounts" subtitle="Shown at checkout for wallet and Raast/IBFT payments" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="JazzCash / EasyPaisa number"><Input value={f.merchant_wallet_number} onChange={set('merchant_wallet_number')} /></Field>
            <Field label="Wallet account title"><Input value={f.merchant_wallet_title} onChange={set('merchant_wallet_title')} /></Field>
            <Field label="Bank"><Input value={f.bank_name} onChange={set('bank_name')} /></Field>
            <Field label="Account title"><Input value={f.bank_account_title} onChange={set('bank_account_title')} /></Field>
            <Field label="IBAN" className="sm:col-span-2"><Input value={f.bank_iban} onChange={(e) => setF((x) => ({ ...x, bank_iban: e.target.value.toUpperCase().replace(/\s/g, '') }))} className="font-mono" /></Field>
            <Field label="Raast ID"><Input value={f.raast_id} onChange={set('raast_id')} /></Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Contact details" subtitle="Footer, contact page and order tracking all read these" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Helpline"><Input value={f.helpline_phone} onChange={set('helpline_phone')} /></Field>
            <Field label="WhatsApp"><Input value={f.whatsapp_number} onChange={set('whatsapp_number')} /></Field>
            <Field label="Landline"><Input value={f.landline_phone} onChange={set('landline_phone')} /></Field>
            <Field label="Hub address" className="sm:col-span-2"><Input value={f.hub_address} onChange={set('hub_address')} /></Field>
          </div>
        </Card>

      </div>
    </>
  );
}

