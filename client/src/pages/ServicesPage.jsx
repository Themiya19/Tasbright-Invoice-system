import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { serviceApi } from '../api/endpoints';
import { formatCurrency } from '../utils/format';

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await serviceApi.list();
      setServices(data.services);
    } catch {
      toast.error('Failed to load services');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id) => {
    if (!confirm('Delete this service?')) return;
    try {
      await serviceApi.remove(id);
      toast.success('Service deleted');
      load();
    } catch {
      toast.error('Delete failed');
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Services</h1>
          <p className="text-sm text-slate-500">Reusable services to speed up invoice creation</p>
        </div>
        <button onClick={() => setCreating(true)}
          className="inline-flex items-center gap-2 bg-brand-navy text-white px-4 py-2.5 rounded-lg font-medium hover:bg-brand-navy/90">
          <Plus size={18} /> Add Service
        </button>
      </header>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">Name</th>
              <th className="text-left px-4 py-3">Description</th>
              <th className="text-right px-4 py-3">Default price</th>
              <th className="text-center px-4 py-3">GST</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" className="text-center py-10 text-slate-400">Loading...</td></tr>
            ) : services.length === 0 ? (
              <tr><td colSpan="5" className="text-center py-12">
                <Sparkles className="mx-auto text-slate-300 mb-2" size={36} />
                <div className="text-slate-500">No services yet</div>
              </td></tr>
            ) : services.map(s => (
              <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{s.name}</td>
                <td className="px-4 py-3 text-slate-600">{s.description || '-'}</td>
                <td className="px-4 py-3 text-right font-medium">{formatCurrency(s.default_price)}</td>
                <td className="px-4 py-3 text-center">{s.gst_applicable ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setEditing(s)} className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-100 rounded"><Pencil size={16} /></button>
                    <button onClick={() => handleDelete(s.id)} className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(creating || editing) && (
        <ServiceFormModal
          service={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

function ServiceFormModal({ service, onClose, onSaved }) {
  const editing = !!service;
  const [form, setForm] = useState({
    name: service?.name || '',
    description: service?.description || '',
    default_price: service?.default_price ?? '',
    gst_applicable: !!service?.gst_applicable,
  });
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name) return toast.error('Name is required');
    setSaving(true);
    try {
      if (editing) await serviceApi.update(service.id, form);
      else await serviceApi.create(form);
      toast.success(editing ? 'Service updated' : 'Service added');
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="font-semibold text-brand-navy">{editing ? 'Edit Service' : 'Add Service'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Name *</span>
            <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Description</span>
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Default price (AUD)</span>
            <input type="number" step="0.01" value={form.default_price} onChange={e => setForm({ ...form, default_price: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.gst_applicable} onChange={e => setForm({ ...form, gst_applicable: e.target.checked })} />
            GST applicable
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving}
              className="bg-brand-navy text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-navy/90 disabled:opacity-60">
              {saving ? 'Saving...' : (editing ? 'Save' : 'Add')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
