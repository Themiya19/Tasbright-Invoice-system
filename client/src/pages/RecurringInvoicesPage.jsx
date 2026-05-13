import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, RotateCw, X, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { recurringApi, clientApi } from '../api/endpoints';
import { formatCurrency, formatDate } from '../utils/format';

const FREQ_LABEL = { weekly: 'Every week', fortnightly: 'Every 2 weeks', monthly: 'Every month' };

export default function RecurringInvoicesPage() {
  const [items, setItems] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await recurringApi.list();
      setItems(data.recurring);
    } catch {
      toast.error('Failed to load recurring invoices');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    clientApi.list().then(d => setClients(d.clients));
  }, []);

  const handleDelete = async (id) => {
    if (!confirm('Delete this recurring invoice?')) return;
    try { await recurringApi.remove(id); toast.success('Deleted'); load(); }
    catch { toast.error('Delete failed'); }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Recurring Invoices</h1>
          <p className="text-sm text-slate-500">Set up regular cleaning clients for automated billing</p>
        </div>
        <button onClick={() => setCreating(true)}
          className="inline-flex items-center gap-2 bg-brand-navy text-white px-4 py-2.5 rounded-lg font-medium hover:bg-brand-navy/90">
          <Plus size={18} /> New Recurring
        </button>
      </header>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-start gap-3">
        <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={18} />
        <div className="text-sm text-amber-900">
          <strong>Setup only —</strong> recurring invoices are stored here but are not automatically generated yet.
          The scheduler (which would run daily and create invoices when <code>next_run_date</code> arrives) is in the project roadmap.
          For now, use this list to remember which clients to invoice manually.
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">Client</th>
              <th className="text-left px-4 py-3">Service</th>
              <th className="text-left px-4 py-3">Frequency</th>
              <th className="text-left px-4 py-3">Next run</th>
              <th className="text-right px-4 py-3">Amount</th>
              <th className="text-center px-4 py-3">Active</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="text-center py-10 text-slate-400">Loading...</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan="7" className="text-center py-12">
                <RotateCw className="mx-auto text-slate-300 mb-2" size={36} />
                <div className="text-slate-500">No recurring schedules yet</div>
              </td></tr>
            ) : items.map(r => (
              <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{r.client_name}</td>
                <td className="px-4 py-3 text-slate-600">{r.service_description}</td>
                <td className="px-4 py-3 text-slate-600">{FREQ_LABEL[r.frequency] || r.frequency}</td>
                <td className="px-4 py-3 text-slate-600">{formatDate(r.next_run_date)}</td>
                <td className="px-4 py-3 text-right font-medium">{formatCurrency((r.amount || 0) + (r.gst || 0))}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs ${r.active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                    {r.active ? 'Active' : 'Paused'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setEditing(r)} className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-100 rounded"><Pencil size={16} /></button>
                    <button onClick={() => handleDelete(r.id)} className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(creating || editing) && (
        <RecurringFormModal
          existing={editing}
          clients={clients}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

function RecurringFormModal({ existing, clients, onClose, onSaved }) {
  const editing = !!existing;
  const [form, setForm] = useState({
    client_id: existing?.client_id || '',
    client_name: existing?.client_name || '',
    client_email: existing?.client_email || '',
    client_address: existing?.client_address || '',
    service_description: existing?.service_description || '',
    amount: existing?.amount ?? '',
    gst: existing?.gst ?? '',
    frequency: existing?.frequency || 'monthly',
    next_run_date: existing?.next_run_date || new Date().toISOString().slice(0, 10),
    active: existing ? !!existing.active : true,
  });
  const [saving, setSaving] = useState(false);

  const handleClientPick = (clientId) => {
    if (!clientId) return setForm(f => ({ ...f, client_id: '' }));
    const c = clients.find(cl => String(cl.id) === String(clientId));
    if (c) setForm(f => ({ ...f, client_id: c.id, client_name: c.name, client_email: c.email || '', client_address: c.address || '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.client_name || !form.service_description || !form.next_run_date)
      return toast.error('Client, service and date are required');
    setSaving(true);
    try {
      if (editing) await recurringApi.update(existing.id, form);
      else await recurringApi.create(form);
      toast.success(editing ? 'Updated' : 'Created');
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 sticky top-0 bg-white">
          <h2 className="font-semibold text-brand-navy">{editing ? 'Edit Recurring Invoice' : 'New Recurring Invoice'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Pick client</span>
            <select value={form.client_id} onChange={(e) => handleClientPick(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
              <option value="">-- Type below --</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <Field label="Client name *" value={form.client_name} onChange={e => setForm({ ...form, client_name: e.target.value })} required />
          <Field label="Client email" type="email" value={form.client_email} onChange={e => setForm({ ...form, client_email: e.target.value })} />
          <Field label="Client address" value={form.client_address} onChange={e => setForm({ ...form, client_address: e.target.value })} />
          <Field label="Service description *" value={form.service_description} onChange={e => setForm({ ...form, service_description: e.target.value })} required />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount" type="number" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
            <Field label="GST" type="number" step="0.01" value={form.gst} onChange={e => setForm({ ...form, gst: e.target.value })} />
          </div>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Frequency *</span>
            <select value={form.frequency} onChange={e => setForm({ ...form, frequency: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
              <option value="weekly">Weekly</option>
              <option value="fortnightly">Fortnightly</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>
          <Field label="Next run date *" type="date" value={form.next_run_date} onChange={e => setForm({ ...form, next_run_date: e.target.value })} required />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} />
            Active
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving}
              className="bg-brand-navy text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-navy/90 disabled:opacity-60">
              {saving ? 'Saving...' : (editing ? 'Save' : 'Create')}
            </button>
          </div>
        </form>
      </div>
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
