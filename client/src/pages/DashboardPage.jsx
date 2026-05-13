import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, Plus, Eye, Download, Pencil, Trash2, Wallet, FileText, DollarSign, TrendingUp,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import toast from 'react-hot-toast';
import { invoiceApi, reportsApi } from '../api/endpoints';
import { formatCurrency, formatDate, statusBadge } from '../utils/format';
import RecordPaymentModal from '../components/invoice/RecordPaymentModal';

export default function DashboardPage() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [monthly, setMonthly] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [paymentTarget, setPaymentTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (q) params.q = q;
      if (status) params.status = status;
      if (from) params.from = from;
      if (to) params.to = to;
      const data = await invoiceApi.list(params);
      setInvoices(data.invoices);
    } catch {
      toast.error('Failed to load invoices');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    reportsApi.monthly().then(d => setMonthly(d.months)).catch(() => {});
    // eslint-disable-next-line
  }, []);

  const handleDelete = async (id) => {
    if (!confirm('Delete this invoice? This cannot be undone.')) return;
    try {
      await invoiceApi.remove(id);
      toast.success('Invoice deleted');
      load();
    } catch {
      toast.error('Delete failed');
    }
  };

  const stats = useMemo(() => {
    const totalBilled = invoices.reduce((s, i) => s + i.total, 0);
    const totalPaid = invoices.reduce((s, i) => s + (i.amount_paid || 0), 0);
    const outstanding = invoices.reduce((s, i) => s + (i.balance || 0), 0);
    return { totalBilled, totalPaid, outstanding, count: invoices.length };
  }, [invoices]);

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Dashboard</h1>
          <p className="text-sm text-slate-500">Manage invoices and payments</p>
        </div>
        <Link to="/invoices/new"
          className="inline-flex items-center gap-2 bg-brand-navy text-white px-4 py-2.5 rounded-lg font-medium hover:bg-brand-navy/90">
          <Plus size={18} /> Create Invoice
        </Link>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={FileText} label="Invoices" value={stats.count} accent="bg-blue-50 text-blue-600" />
        <StatCard icon={DollarSign} label="Total Billed" value={formatCurrency(stats.totalBilled)} accent="bg-indigo-50 text-indigo-600" />
        <StatCard icon={Wallet} label="Total Paid" value={formatCurrency(stats.totalPaid)} accent="bg-green-50 text-green-600" />
        <StatCard icon={TrendingUp} label="Outstanding" value={formatCurrency(stats.outstanding)} accent="bg-amber-50 text-amber-600" />
      </div>

      {/* Mini chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-6">
        <h2 className="font-semibold text-brand-navy mb-3 text-sm uppercase tracking-wider">Monthly performance</h2>
        <div style={{ width: '100%', height: 220 }}>
          <ResponsiveContainer>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => formatCurrency(v)} />
              <Bar dataKey="paid" fill="#4eb4a4" name="Received" />
              <Bar dataKey="billed" fill="#0e2a5a" name="Billed" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="md:col-span-2 relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search invoice no, client name or email"
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm">
            <option value="">All statuses</option>
            <option value="paid">Paid</option>
            <option value="partial">Partially Paid</option>
            <option value="unpaid">Unpaid</option>
          </select>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
        </div>
        <div className="flex justify-end gap-2 mt-3">
          <button onClick={() => { setQ(''); setStatus(''); setFrom(''); setTo(''); setTimeout(load, 0); }}
            className="px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">Reset</button>
          <button onClick={load} className="px-4 py-1.5 text-sm bg-brand-teal text-white rounded-lg hover:bg-brand-tealDark">Apply filters</button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left px-4 py-3">Invoice #</th>
                <th className="text-left px-4 py-3">Client</th>
                <th className="text-left px-4 py-3">Date</th>
                <th className="text-right px-4 py-3">Total</th>
                <th className="text-right px-4 py-3">Balance</th>
                <th className="text-center px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="text-center py-10 text-slate-400">Loading...</td></tr>
              ) : invoices.length === 0 ? (
                <tr><td colSpan="7" className="text-center py-12">
                  <FileText className="mx-auto text-slate-300 mb-2" size={36} />
                  <div className="text-slate-500 mb-3">No invoices yet</div>
                  <Link to="/invoices/new" className="inline-flex items-center gap-1 text-brand-teal hover:underline">
                    <Plus size={16} /> Create your first invoice
                  </Link>
                </td></tr>
              ) : invoices.map((inv) => {
                const badge = statusBadge(inv.status);
                return (
                  <tr key={inv.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-medium text-brand-navy">{inv.invoice_number}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{inv.client_name}</div>
                      <div className="text-xs text-slate-500">{inv.client_email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(inv.issue_date)}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatCurrency(inv.total)}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{formatCurrency(inv.balance)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${badge.color}`}>{badge.label}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/invoices/${inv.id}/preview`} title="Preview"
                          className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-100 rounded"><Eye size={16} /></Link>
                        <Link to={`/invoices/${inv.id}/preview?download=1`} title="Download PDF"
                          className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-100 rounded"><Download size={16} /></Link>
                        <Link to={`/invoices/${inv.id}/edit`} title="Edit"
                          className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-100 rounded"><Pencil size={16} /></Link>
                        <button onClick={() => setPaymentTarget(inv)} title="Record payment"
                          className="p-1.5 text-slate-500 hover:text-green-600 hover:bg-slate-100 rounded"><Wallet size={16} /></button>
                        <button onClick={() => handleDelete(inv.id)} title="Delete"
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {paymentTarget && (
        <RecordPaymentModal
          invoice={paymentTarget}
          onClose={() => setPaymentTarget(null)}
          onSaved={() => { setPaymentTarget(null); load(); }}
        />
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${accent}`}>
        <Icon size={20} />
      </div>
      <div>
        <div className="text-xs text-slate-500">{label}</div>
        <div className="text-lg font-bold text-brand-navy">{value}</div>
      </div>
    </div>
  );
}
