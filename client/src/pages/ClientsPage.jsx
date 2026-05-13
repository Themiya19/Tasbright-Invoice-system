import { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Users, Mail, Phone, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import { clientApi } from '../api/endpoints';
import { formatCurrency } from '../utils/format';
import ClientFormModal from '../components/client/ClientFormModal';

export default function ClientsPage() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { clients } = await clientApi.list(q ? { q } : {});
      setClients(clients);
    } catch {
      toast.error('Failed to load clients');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const handleDelete = async (id) => {
    if (!confirm('Delete this client? Their invoices will remain but be unlinked.')) return;
    try {
      await clientApi.remove(id);
      toast.success('Client deleted');
      load();
    } catch {
      toast.error('Delete failed');
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Clients</h1>
          <p className="text-sm text-slate-500">Your customer database</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 bg-brand-navy text-white px-4 py-2.5 rounded-lg font-medium hover:bg-brand-navy/90"
        >
          <Plus size={18} /> Add Client
        </button>
      </header>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
        <div className="relative max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search by name, email or phone"
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">Name</th>
              <th className="text-left px-4 py-3">Contact</th>
              <th className="text-left px-4 py-3">Address</th>
              <th className="text-right px-4 py-3">Invoices</th>
              <th className="text-right px-4 py-3">Total Billed</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="text-center py-10 text-slate-400">Loading...</td></tr>
            ) : clients.length === 0 ? (
              <tr>
                <td colSpan="6" className="text-center py-12">
                  <Users className="mx-auto text-slate-300 mb-2" size={36} />
                  <div className="text-slate-500 mb-3">No clients yet</div>
                  <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-1 text-brand-teal hover:underline">
                    <Plus size={16} /> Add your first client
                  </button>
                </td>
              </tr>
            ) : clients.map(c => (
              <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{c.name}</td>
                <td className="px-4 py-3">
                  {c.email && <div className="flex items-center gap-1 text-xs text-slate-600"><Mail size={12} /> {c.email}</div>}
                  {c.phone && <div className="flex items-center gap-1 text-xs text-slate-600"><Phone size={12} /> {c.phone}</div>}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {c.address && <div className="flex items-start gap-1"><MapPin size={12} className="mt-0.5" /> {c.address}</div>}
                </td>
                <td className="px-4 py-3 text-right text-slate-700">{c.invoice_count || 0}</td>
                <td className="px-4 py-3 text-right font-medium">{formatCurrency(c.total_billed)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setEditing(c)} className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-100 rounded" title="Edit">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => handleDelete(c.id)} className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded" title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(showCreate || editing) && (
        <ClientFormModal
          client={editing}
          onClose={() => { setShowCreate(false); setEditing(null); }}
          onSaved={() => { setShowCreate(false); setEditing(null); load(); }}
        />
      )}
    </div>
  );
}
