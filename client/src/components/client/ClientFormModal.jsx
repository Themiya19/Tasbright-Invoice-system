import { useState } from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { clientApi } from '../../api/endpoints';

export default function ClientFormModal({ client, onClose, onSaved }) {
  const editing = !!client;
  const [form, setForm] = useState({
    name: client?.name || '',
    email: client?.email || '',
    phone: client?.phone || '',
    address: client?.address || '',
    abn: client?.abn || '',
    notes: client?.notes || '',
  });
  const [saving, setSaving] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name) return toast.error('Name is required');
    setSaving(true);
    try {
      if (editing) {
        await clientApi.update(client.id, form);
        toast.success('Client updated');
      } else {
        await clientApi.create(form);
        toast.success('Client added');
      }
      onSaved?.();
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
          <h2 className="font-semibold text-brand-navy">{editing ? 'Edit Client' : 'Add Client'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={20} /></button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          <Field label="Name *" name="name" value={form.name} onChange={change} required />
          <Field label="Email" name="email" type="email" value={form.email} onChange={change} />
          <Field label="Phone" name="phone" value={form.phone} onChange={change} />
          <Field label="Address" name="address" value={form.address} onChange={change} />
          <Field label="ABN" name="abn" value={form.abn} onChange={change} />
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Notes</span>
            <textarea name="notes" value={form.notes} onChange={change} rows={3}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="bg-brand-navy text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-navy/90 disabled:opacity-60">
              {saving ? 'Saving...' : (editing ? 'Save Changes' : 'Add Client')}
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
