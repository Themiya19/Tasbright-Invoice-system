import { useEffect, useState } from 'react';
import { Building2, Banknote, Lock, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { user } = useAuth();
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    settingsApi.get()
      .then(d => setSettings(d.settings))
      .catch(() => toast.error('Failed to load settings'))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (e) => setSettings({ ...settings, [e.target.name]: e.target.value });

  const saveCompany = async () => {
    setSaving(true);
    try {
      await settingsApi.update(settings);
      toast.success('Settings saved');
    } catch {
      toast.error('Save failed');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (passwords.new_password !== passwords.confirm) return toast.error('Passwords do not match');
    if (passwords.new_password.length < 6) return toast.error('Min 6 characters');
    setPwSaving(true);
    try {
      await settingsApi.changePassword({
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      });
      toast.success('Password changed');
      setPasswords({ current_password: '', new_password: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    } finally {
      setPwSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-brand-navy">Settings</h1>
        <p className="text-sm text-slate-500">Company info, payment details, and account</p>
      </header>

      {/* Company info */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
          <Building2 size={18} className="text-brand-navy" />
          <h2 className="font-semibold text-brand-navy">Company Information</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Company name" name="company_name" value={settings.company_name || ''} onChange={handleChange} />
          <Field label="ABN" name="company_abn" value={settings.company_abn || ''} onChange={handleChange} />
          <Field label="Phone" name="company_phone" value={settings.company_phone || ''} onChange={handleChange} />
          <Field label="Email" name="company_email" type="email" value={settings.company_email || ''} onChange={handleChange} />
        </div>
      </section>

      {/* Bank info */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
          <Banknote size={18} className="text-brand-navy" />
          <h2 className="font-semibold text-brand-navy">Bank / Payment Details</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Account name" name="bank_name" value={settings.bank_name || ''} onChange={handleChange} />
          <Field label="BSB" name="bank_bsb" value={settings.bank_bsb || ''} onChange={handleChange} />
          <Field label="Account number" name="bank_account" value={settings.bank_account || ''} onChange={handleChange} />
        </div>
        <div className="mt-4">
          <Field label="Payment note (shown on every invoice)" name="payment_note" value={settings.payment_note || ''} onChange={handleChange} />
        </div>

        <div className="flex justify-end mt-6 pt-4 border-t border-slate-100">
          <button onClick={saveCompany} disabled={saving}
            className="inline-flex items-center gap-2 bg-brand-navy text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-brand-navy/90 disabled:opacity-60">
            <Save size={16} /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
        <p className="text-xs text-slate-400 mt-3">
          Note: invoice template currently reads from <code>client/src/utils/companyInfo.js</code>.
          To make the template pick up settings dynamically, refactor that file to call <code>settingsApi.get()</code>.
        </p>
      </section>

      {/* Password */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
          <Lock size={18} className="text-brand-navy" />
          <h2 className="font-semibold text-brand-navy">Change Password</h2>
        </div>
        <form onSubmit={changePassword} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Current password" type="password" required
            value={passwords.current_password}
            onChange={e => setPasswords({ ...passwords, current_password: e.target.value })} />
          <Field label="New password" type="password" required
            value={passwords.new_password}
            onChange={e => setPasswords({ ...passwords, new_password: e.target.value })} />
          <Field label="Confirm new" type="password" required
            value={passwords.confirm}
            onChange={e => setPasswords({ ...passwords, confirm: e.target.value })} />

          <div className="md:col-span-3 flex justify-end">
            <button type="submit" disabled={pwSaving}
              className="bg-brand-navy text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-brand-navy/90 disabled:opacity-60">
              {pwSaving ? 'Changing...' : 'Change Password'}
            </button>
          </div>
        </form>

        <div className="mt-4 pt-4 border-t border-slate-100 text-sm text-slate-500">
          Logged in as: <span className="font-medium text-slate-800">{user?.email}</span>
        </div>
      </section>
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
