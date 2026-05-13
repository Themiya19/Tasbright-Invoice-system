import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Download, Pencil, Trash2, FileSignature, ArrowRightCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { quoteApi } from '../api/endpoints';
import { formatCurrency, formatDate } from '../utils/format';

const STATUS_STYLES = {
  draft:     { label: 'Draft',    color: 'bg-slate-100 text-slate-700' },
  sent:      { label: 'Sent',     color: 'bg-blue-100 text-blue-700' },
  accepted:  { label: 'Accepted', color: 'bg-green-100 text-green-700' },
  declined:  { label: 'Declined', color: 'bg-rose-100 text-rose-700' },
  converted: { label: 'Converted', color: 'bg-indigo-100 text-indigo-700' },
};

export default function QuotesPage() {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (q) params.q = q;
      if (status) params.status = status;
      const data = await quoteApi.list(params);
      setQuotes(data.quotes);
    } catch {
      toast.error('Failed to load quotes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const handleDelete = async (id) => {
    if (!confirm('Delete this quote?')) return;
    try {
      await quoteApi.remove(id);
      toast.success('Quote deleted');
      load();
    } catch {
      toast.error('Delete failed');
    }
  };

  const handleConvert = async (quote) => {
    if (!confirm(`Convert quote ${quote.quote_number} into an invoice?`)) return;
    try {
      const { invoice } = await quoteApi.convert(quote.id);
      toast.success(`Invoice ${invoice.invoice_number} created from quote`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Convert failed');
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Quotes</h1>
          <p className="text-sm text-slate-500">Send estimates to clients and convert them to invoices</p>
        </div>
        <Link to="/quotes/new"
          className="inline-flex items-center gap-2 bg-brand-navy text-white px-4 py-2.5 rounded-lg font-medium hover:bg-brand-navy/90">
          <Plus size={18} /> New Quote
        </Link>
      </header>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search quote no, client name or email"
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40">
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="accepted">Accepted</option>
            <option value="declined">Declined</option>
            <option value="converted">Converted</option>
          </select>
          <button onClick={load} className="px-4 py-2 text-sm bg-brand-teal text-white rounded-lg hover:bg-brand-tealDark">Apply filters</button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">Quote #</th>
              <th className="text-left px-4 py-3">Client</th>
              <th className="text-left px-4 py-3">Date</th>
              <th className="text-left px-4 py-3">Valid until</th>
              <th className="text-right px-4 py-3">Total</th>
              <th className="text-center px-4 py-3">Status</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="text-center py-10 text-slate-400">Loading...</td></tr>
            ) : quotes.length === 0 ? (
              <tr><td colSpan="7" className="text-center py-12">
                <FileSignature className="mx-auto text-slate-300 mb-2" size={36} />
                <div className="text-slate-500 mb-3">No quotes yet</div>
                <Link to="/quotes/new" className="inline-flex items-center gap-1 text-brand-teal hover:underline">
                  <Plus size={16} /> Create your first quote
                </Link>
              </td></tr>
            ) : quotes.map(q => {
              const badge = STATUS_STYLES[q.status] || STATUS_STYLES.draft;
              return (
                <tr key={q.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-medium text-brand-navy">{q.quote_number}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{q.client_name}</div>
                    <div className="text-xs text-slate-500">{q.client_email}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(q.issue_date)}</td>
                  <td className="px-4 py-3 text-slate-600">{q.valid_until ? formatDate(q.valid_until) : '-'}</td>
                  <td className="px-4 py-3 text-right font-medium">{formatCurrency(q.total)}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${badge.color}`}>
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link to={`/quotes/${q.id}/preview`} title="Preview"
                        className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-100 rounded">
                        <Eye size={16} />
                      </Link>
                      {q.status !== 'converted' && (
                        <button onClick={() => handleConvert(q)} title="Convert to invoice"
                          className="p-1.5 text-slate-500 hover:text-green-600 hover:bg-slate-100 rounded">
                          <ArrowRightCircle size={16} />
                        </button>
                      )}
                      <Link to={`/quotes/${q.id}/edit`} title="Edit"
                        className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-100 rounded">
                        <Pencil size={16} />
                      </Link>
                      <button onClick={() => handleDelete(q.id)} title="Delete"
                        className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
