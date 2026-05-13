import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { settingsApi } from '../api/endpoints';
import { useAuth } from './AuthContext';

const DEFAULTS = {
  company_name: 'TASBRIGHT CLEANING SERVICES PTY LTD',
  company_phone: '0450 207 285',
  company_email: 'tasbrightcleaning@gmail.com',
  company_abn: '87 646 031 478',
  bank_name: 'TASBRIGHT CLEANING SERVICES',
  bank_bsb: '017010',
  bank_account: '151856586',
  payment_note: 'Please mention the invoice number as the payment reference',
};

const SettingsContext = createContext({
  settings: DEFAULTS,
  company: companyFromSettings(DEFAULTS),
  refresh: () => {},
  loading: false,
});

function companyFromSettings(s) {
  return {
    name: s.company_name || DEFAULTS.company_name,
    phone: s.company_phone || DEFAULTS.company_phone,
    email: s.company_email || DEFAULTS.company_email,
    abn: s.company_abn || DEFAULTS.company_abn,
    bank: {
      name: s.bank_name || DEFAULTS.bank_name,
      bsb: s.bank_bsb || DEFAULTS.bank_bsb,
      accountNumber: s.bank_account || DEFAULTS.bank_account,
    },
    paymentNote: s.payment_note || DEFAULTS.payment_note,
  };
}

export function SettingsProvider({ children }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState(DEFAULTS);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { settings: s } = await settingsApi.get();
      setSettings({ ...DEFAULTS, ...s });
    } catch {
      // Keep defaults silently — invoice template will still render
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <SettingsContext.Provider value={{ settings, company: companyFromSettings(settings), refresh, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export const useSettings = () => useContext(SettingsContext);
