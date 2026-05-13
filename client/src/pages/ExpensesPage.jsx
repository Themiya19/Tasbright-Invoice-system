import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Receipt, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { expenseApi } from '../api/endpoints';
import { formatCurrency, formatDate } from '../utils/format';

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState([]);
  const [totals, setTotals] = useState({ total: 0 });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (q) params.q = q;
      if (category) params.category = category;
      const data = await expenseApi.list(params);
      setExpenses(data.expenses);
      setTotals(data.totals);
    } catch {
      toast.error('Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    expenseApi.categories().then(d => setCategories(d.categories));
    load();
    // eslint-disable-next-line
  }, []);

  const handleDelete = async (id) => {
    if (!confirm('Delete this expense?')) return;
    try {
      await expenseApi.remove(id);
      toast.success('Expense deleted');
      load();
    } catch {
      toast.error('Delete failed');
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Expenses</h1>
          <p className="text-sm text-slate-500">Track business expenses for profit/loss reporting</p>
        </div>
        <button onClick={() => setCreating(true)}
          className="inline-flex items-center gap-2 bg-brand-navy text-white px-4 py-2.5 rounded-lg font-medium hover:bg-brand-navy/90">
          <Plus size={18} /> Add Expense
        </button>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total expenses (all time)</div>
          <div className="text-xl font-bold text-rose-600">{formatCurrency(totals.total)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Records</div>
          <div className="text-xl font-bold text-brand-navy">{expenses.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Filtered total</div>
          <div className="text-xl font-bold text-brand-navy">
            {formatCurrency(expenses.reduce((s, e) => s + e.amount, 0))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search description or vendor"
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm">
            <option value="">All categories</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <button onClick={load} className="px-4 py-2 text-sm bg-brand-teal text-white rounded-lg hover:bg-brand-tealDark">Apply</button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">Date</th>
              <th className="text-left px-4 py-3">Category</th>
              <th className="text-left px-4 py-3">Description</th>
              <th className="text-left px-4 py-3">Vendor</th>
              <th className="text-right px-4 py-3">Amount</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="text-center py-10 text-slate-400">Loading...</td></tr>
            ) : expenses.length === 0 ? (
              <tr><td colSpan="6" className="text-center py-12">
                <Receipt className="mx-auto text-slate-300 mb-2" size={36} />
                <div className="text-slate-500">No expenses yet</div>
              </td></tr>
            ) : expenses.map(e => (
              <tr key={e.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-600">{formatDate(e.expense_date)}</td>
                <td className="px-4 py-3">
                  <span className="inline-block px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs">{e.category}</span>
                </td>
                <td className="px-4 py-3 text-slate-800">{e.description}</td>
                <td className="px-4 py-3 text-slate-600">{e.vendor || '-'}</td>
                <td className="px-4 py-3 text-right font-medium text-rose-600">{formatCurrency(e.amount)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setEditing(e)} className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-100 rounded"><Pencil size={16} /></button>
                    <button onClick={() => handleDelete(e.id)} className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(creating || editing) && (
        <ExpenseFormModal
          expense={editing}
          categories={categories}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

function ExpenseFormModal({ expense, categories, onClose, onSaved }) {
  const editing = !!expense;
  const [form, setForm] = useState({
    category: expense?.category || categories[0] || 'Supplies',
    description: expense?.description || '',
    amount: expense?.amount ?? '',
    expense_date: expense?.expense_date || new Date().toISOString().slice(0, 10),
    vendor: expense?.vendor || '',
    notes: expense?.notes || '',
  });
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.description || !form.amount) return toast.error('Description and amount required');
    setSaving(true);
    try {
      if (editing) await expenseApi.update(expense.id, form);
      else await expenseApi.create(form);
      toast.success(editing ? 'Expense updated' : 'Expense added');
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 sticky top-0 bg-white">
          <h2 className="font-semibold text-brand-navy">{editing ? 'Edit Expense' : 'Add Expense'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Category *</span>
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <Field label="Description *" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required />
          <Field label="Amount *" type="number" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
          <Field label="Date *" type="date" value={form.expense_date} onChange={e => setForm({ ...form, expense_date: e.target.value })} required />
          <Field label="Vendor" value={form.vendor} onChange={e => setForm({ ...form, vendor: e.target.value })} />
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Notes</span>
            <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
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

function Field({ label, ...props }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">{label}</span>
      <input {...props} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
    </label>
  );
}
