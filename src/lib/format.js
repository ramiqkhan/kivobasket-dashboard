export const rs = (n) => `Rs. ${Math.round(Number(n) || 0).toLocaleString('en-US')}`;
export const num = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');

export function compactRs(n) {
  n = Number(n) || 0;
  if (n >= 10_000_000) return `Rs. ${(n / 10_000_000).toFixed(2)} Cr`;
  if (n >= 100_000) return `Rs. ${(n / 100_000).toFixed(2)} Lakh`;
  return rs(n);
}

// +923001234567 → 0300-1234567
export function phone(p) {
  if (!p) return '';
  const m = String(p).match(/^\+92(3\d{2})(\d{7})$/);
  return m ? `0${m[1]}-${m[2]}` : p;
}
export const waLink = (p, text = '') =>
  `https://wa.me/${String(p).replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
export const telLink = (p) => `tel:${p}`;

export function dateTime(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
}
export function date(isoStr) {
  if (!isoStr) return '';
  return new Date(isoStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function time(isoStr) {
  return new Date(isoStr).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
}
export function ago(isoStr) {
  const s = (Date.now() - new Date(isoStr).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
export const minutesSince = (isoStr) => Math.floor((Date.now() - new Date(isoStr).getTime()) / 60000);

export function ymd(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export const STATUS = {
  placed: { label: 'Placed', tone: 'slate' },
  payment_pending: { label: 'Payment pending', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'sky' },
  packing: { label: 'Packing & QC', tone: 'violet' },
  out_for_delivery: { label: 'Out for delivery', tone: 'orange' },
  delivered: { label: 'Delivered', tone: 'emerald' },
  cancelled: { label: 'Cancelled', tone: 'rose' },
};
export const PAYMENT_STATUS = {
  pending: { label: 'Pending', tone: 'amber' },
  verified: { label: 'Verified', tone: 'emerald' },
  rejected: { label: 'Rejected', tone: 'rose' },
  collected: { label: 'Cash collected', tone: 'emerald' },
};
export const METHOD = { cod: 'Cash', wallet: 'Wallet', raast: 'Raast / IBFT' };
export const SLOT = { express: 'Express · 30 min', evening: 'Evening · 6–9 PM' };

export function paymentStatusLabel(p) {
  if (p.method === 'cod' && p.status === 'pending') return { label: 'Cash on delivery', tone: 'slate' };
  return PAYMENT_STATUS[p.status] || { label: p.status, tone: 'slate' };
}
