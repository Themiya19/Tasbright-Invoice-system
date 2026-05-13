export const formatCurrency = (n) => {
  const num = Number(n) || 0;
  return num.toLocaleString('en-AU', { style: 'currency', currency: 'AUD' });
};

export const formatDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

export const statusBadge = (status) => {
  switch (status) {
    case 'paid':    return { label: 'Paid',          color: 'bg-green-100 text-green-700' };
    case 'partial': return { label: 'Partially Paid', color: 'bg-amber-100 text-amber-700' };
    default:        return { label: 'Unpaid',         color: 'bg-rose-100 text-rose-700' };
  }
};
