import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Save, Plus, Trash2, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { invoiceApi, clientApi, serviceApi } from '../api/endpoints';
import { formatCurrency } from '../utils/format';

const todayISO = () => new Date().toISOString().slice(0, 10);

const blank = {
  client_id: '',
  client_name: '',
  client_email: '',
  client_address: '',
  issue_date: todayISO(),
  due_date: '',
  gst: '',
  notes: '',
  items: [{ description: '', quantity: 1, unit_price: '' }],
};

export default function InvoiceFormPage({ mode = 'create' }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(blank);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);

  useEffect(() => {
    clientApi.list().then(d => setClients(d.clients)).catch(() => {});
    serviceApi.list().then(d => setServices(d.services)).catch(() => {});
  }, []);

  useEffect(() => {
    if (mode !== 'edit') return;
    invoiceApi.get(id)
      .then(({ invoice }) => {
        setForm({
          client_id: invoice.client_id || '',
          client_name: invoice.client_name || '',
          client_email: invoice.client_email || '',
          client_address: invoice.client_address || '',
          issue_date: invoice.issue_date || todayISO(),
          due_date: invoice.due_date || '',
          gst: invoice.gst ?? '',
          notes: invoice.notes || '',
          items: invoice.items?.length
            ? invoice.items.map(it => ({
                description: it.description,
                quantity: it.quantity,
                unit_price: it.unit_price,
              }))
            : [{ description: invoice.service_description || '', quantity: 1, unit_price: invoice.amount || 0 }],
        });
      })
      .catch(() => toast.error('Failed to load invoice'))
      .finally(() => setLoading(false));
  }, [id, mode]);

  const handleField = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleClientPick = (clientId) => {
    if (!clientId) {
      setForm(f => ({ ...f, client_id: '', client_name: '', client_email: '', client_address: '' }));
      return;
    }
    const c = clients.find(cl => String(cl.id) === String(clientId));
    if (c) {
      setForm(f => ({
        ...f,
        client_id: c.id,
        client_name: c.name,
        client_email: c.email || '',
        client_address: c.address || '',
      }));
    }
  };

  const updateItem = (idx, field, value) => {
    setForm(f => ({
      ...f,
      items: f.items.map((it, i) => i === idx ? { ...it, [field]: value } : it),
    }));
  };

  const addItem = () => setForm(f => ({ ...f, items: [...f.items, { description: '', quantity: 1, unit_price: '' }] }));

  const removeItem = (idx) => setForm(f => ({
    ...f,
    items: f.items.length === 1 ? f.items : f.items.filter((_, i) => i !== idx),
  }));

  const addServiceItem = (svc) => {
    setForm(f => ({
      ...f,
      items: [...f.items, { description: svc.name, quantity: 1, unit_price: svc.default_price }],
    }));
  };

  const subtotal = form.items.reduce((s, it) => s + ((Number(it.quantity) || 0) * (Number(it.unit_price) || 0)), 0);
  const gstNum = Number(form.gst) || 0;
  const total = +(subtotal + gstNum).toFixed(2);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.client_name || !form.issue_date) return toast.error('Client name and date are required');
    const validItems = form.items.filter(it => it.description);
    if (validItems.length === 0) return toast.error('Add at least one line item');

    setSaving(true);
    try {
      const payload = {
        client_id: form.client_id || null,
        client_name: form.client_name,
        client_email: form.client_email,
        client_address: form.client_address,
        issue_date: form.issue_date,
        due_date: form.due_date || null,
        service_description: validItems[0].description,
        gst: gstNum,
        notes: form.notes,
        items: validItems.map(it => ({
          description: it.description,
          quantity: Number(it.quantity) || 1,
          unit_price: Number(it.unit_price) || 0,
        })),
      };
      const { invoice } = mode === 'edit'
        ? await invoiceApi.update(id, payload)
        : await invoiceApi.create(payload);
      toast.success(mode === 'edit' ? 'Invoice updated' : `Invoice ${invoice.invoice_number} created`);
      navigate(`/invoices/${invoice.id}/preview`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-navy mb-4">
        <ArrowLeft size={16} /> Back to Dashboard
      </Link>
      <h1 className="text-2xl font-bold text-brand-navy mb-1">
        {mode === 'edit' ? 'Edit Invoice' : 'Create Invoice'}
      </h1>
      <p className="text-sm text-slate-500 mb-6">
        Invoice numbers are generated automatically.
      </p>

      <form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <section>
          <h2 className="text-sm font-semibold text-brand-navy uppercase tracking-wider mb-3">Client</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Pick a saved client</label>
              <select value={form.client_id} onChange={(e) => handleClientPick(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40">
                <option value="">-- New / one-off --</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <Field label="Client name *" name="client_name" value={form.client_name} onChange={handleField} required />
            <Field label="Email" name="client_email" type="email" value={form.client_email} onChange={handleField} />
            <Field label="Address" name="client_address" value={form.client_address} onChange={handleField} />
            <Field label="Issue date *" name="issue_date" type="date" value={form.issue_date} onChange={handleField} required />
            <Field label="Due date" name="due_date" type="date" value={form.due_date} onChange={handleField} />
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-brand-navy uppercase tracking-wider">Line items</h2>
            {services.length > 0 && (
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-brand-teal" />
                <select onChange={(e) => {
                    const svc = services.find(s => String(s.id) === e.target.value);
                    if (svc) addServiceItem(svc);
                    e.target.value = '';
                  }}
                  className="text-xs px-2 py-1 border border-slate-300 rounded">
                  <option value="">Add from services...</option>
                  {services.map(s => <option key={s.id} value={s.id}>{s.name} ({formatCurrency(s.default_price)})</option>)}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="hidden md:grid grid-cols-12 gap-2 text-xs text-slate-500 px-1">
              <div className="col-span-6">Description</div>
              <div className="col-span-2 text-center">Qty</div>
              <div className="col-span-2 text-right">Unit price</div>
              <div className="col-span-2 text-right">Amount</div>
            </div>

            {form.items.map((it, idx) => {
              const amount = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0);
              return (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    value={it.description}
                    onChange={(e) => updateItem(idx, 'description', e.target.value)}
                    placeholder="Service description"
                    className="col-span-12 md:col-span-6 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={it.quantity}
                    onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                    placeholder="1"
                    className="col-span-4 md:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm text-center focus:outline-none focus:ring-2 focus:ring-brand-teal/40"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={it.unit_price}
                    onChange={(e) => updateItem(idx, 'unit_price', e.target.value)}
                    placeholder="0.00"
                    className="col-span-4 md:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm text-right focus:outline-none focus:ring-2 focus:ring-brand-teal/40"
                  />
                  <div className="col-span-3 md:col-span-2 text-right font-medium text-slate-700">{formatCurrency(amount)}</div>
                  <button type="button" onClick={() => removeItem(idx)} className="col-span-1 text-slate-400 hover:text-rose-600">
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>

          <button type="button" onClick={addItem}
            className="mt-3 inline-flex items-center gap-1 text-sm text-brand-teal hover:underline">
            <Plus size={16} /> Add line
          </button>
        </section>

        <section>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="GST" name="gst" type="number" step="0.01" value={form.gst} onChange={handleField} placeholder="0.00" />
          </div>
        </section>

        <section>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Notes (optional)</span>
            <textarea name="notes" value={form.notes} onChange={handleField} rows={3}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </label>
        </section>

        <div className="bg-slate-50 rounded-lg p-4 flex items-center justify-between">
          <div className="text-sm text-slate-500">
            Subtotal {formatCurrency(subtotal)} · GST {formatCurrency(gstNum)}
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Total</div>
            <div className="text-2xl font-bold text-brand-navy">{formatCurrency(total)}</div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate('/')} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
          <button type="submit" disabled={saving}
            className="inline-flex items-center gap-2 bg-brand-navy text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-brand-navy/90 disabled:opacity-60">
            <Save size={16} /> {saving ? 'Saving...' : (mode === 'edit' ? 'Save Changes' : 'Generate Invoice')}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, ...props }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">{label}</span>
      <input {...props} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
    </label>
  );
}
