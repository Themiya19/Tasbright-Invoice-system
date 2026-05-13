import { useEffect, useState } from 'react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { DollarSign, Wallet, TrendingDown, TrendingUp, Users, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import { reportsApi } from '../api/endpoints';
import { formatCurrency } from '../utils/format';

export default function ReportsPage() {
  const [summary, setSummary] = useState(null);
  const [monthly, setMonthly] = useState([]);
  const [statusBreakdown, setStatusBreakdown] = useState([]);
  const [topClients, setTopClients] = useState([]);
  const [expenseBreakdown, setExpenseBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [s, m, st, tc, eb] = await Promise.all([
          reportsApi.summary(),
          reportsApi.monthly(),
          reportsApi.statusBreakdown(),
          reportsApi.topClients(),
          reportsApi.expenseBreakdown(),
        ]);
        setSummary(s);
        setMonthly(m.months);
        setStatusBreakdown(st.breakdown);
        setTopClients(tc.clients);
        setExpenseBreakdown(eb.categories);
      } catch {
        toast.error('Failed to load reports');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading || !summary) return <div className="p-8 text-slate-400">Loading reports...</div>;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-brand-navy">Reports & Analytics</h1>
        <p className="text-sm text-slate-500">Business insights for the last 12 months</p>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={DollarSign} label="Total Billed" value={formatCurrency(summary.totalBilled)} color="text-blue-600" bg="bg-blue-50" />
        <StatCard icon={Wallet}     label="Total Received" value={formatCurrency(summary.totalPaid)} color="text-green-600" bg="bg-green-50" />
        <StatCard icon={TrendingDown} label="Expenses" value={formatCurrency(summary.totalExpenses)} color="text-rose-600" bg="bg-rose-50" />
        <StatCard icon={TrendingUp}  label="Net Profit" value={formatCurrency(summary.netProfit)}
          color={summary.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}
          bg={summary.netProfit >= 0 ? 'bg-emerald-50' : 'bg-rose-50'} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={FileText} label="Invoices" value={summary.invoices} color="text-indigo-600" bg="bg-indigo-50" />
        <StatCard icon={Users}    label="Clients"  value={summary.clients}   color="text-purple-600" bg="bg-purple-50" />
        <StatCard icon={FileText} label="Quotes"    value={summary.quotes}    color="text-amber-600" bg="bg-amber-50" />
        <StatCard icon={Wallet}   label="Outstanding" value={formatCurrency(summary.outstanding)} color="text-orange-600" bg="bg-orange-50" />
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-semibold text-brand-navy mb-4">Monthly revenue vs expenses</h2>
        <div style={{ width: '100%', height: 320 }}>
          <ResponsiveContainer>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => formatCurrency(v)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="paid" fill="#16a34a" name="Received" />
              <Bar dataKey="billed" fill="#3b82f6" name="Billed" />
              <Bar dataKey="expenses" fill="#dc2626" name="Expenses" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-semibold text-brand-navy mb-4">Invoice status breakdown</h2>
          {statusBreakdown.every(s => s.value === 0) ? (
            <div className="text-sm text-slate-400 text-center py-10">No invoices yet</div>
          ) : (
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={statusBreakdown} dataKey="value" nameKey="name" outerRadius={90} label>
                    {statusBreakdown.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-semibold text-brand-navy mb-4">Expenses by category</h2>
          {expenseBreakdown.length === 0 ? (
            <div className="text-sm text-slate-400 text-center py-10">No expenses yet</div>
          ) : (
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={expenseBreakdown} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="category" type="category" tick={{ fontSize: 11 }} width={90} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Bar dataKey="total" fill="#dc2626" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-semibold text-brand-navy mb-4">Top 10 clients by revenue</h2>
        {topClients.length === 0 ? (
          <div className="text-sm text-slate-400 text-center py-10">No invoices yet</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left py-2">Client</th>
                <th className="text-right py-2">Invoices</th>
                <th className="text-right py-2">Total billed</th>
              </tr>
            </thead>
            <tbody>
              {topClients.map((c, idx) => (
                <tr key={idx} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 font-medium">{c.client_name}</td>
                  <td className="py-2 text-right">{c.invoice_count}</td>
                  <td className="py-2 text-right font-medium">{formatCurrency(c.total_billed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color, bg }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${bg} ${color}`}>
        <Icon size={20} />
      </div>
      <div className="min-w-0">
        <div className="text-xs text-slate-500">{label}</div>
        <div className={`text-lg font-bold truncate ${color}`}>{value}</div>
      </div>
    </div>
  );
}
