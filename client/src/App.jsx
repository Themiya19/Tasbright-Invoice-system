import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import InvoiceFormPage from './pages/InvoiceFormPage';
import InvoicePreviewPage from './pages/InvoicePreviewPage';
import ClientsPage from './pages/ClientsPage';
import ServicesPage from './pages/ServicesPage';
import QuotesPage from './pages/QuotesPage';
import QuoteFormPage from './pages/QuoteFormPage';
import QuotePreviewPage from './pages/QuotePreviewPage';
import ExpensesPage from './pages/ExpensesPage';
import RecurringInvoicesPage from './pages/RecurringInvoicesPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/reports" element={<ReportsPage />} />

        <Route path="/invoices/new" element={<InvoiceFormPage mode="create" />} />
        <Route path="/invoices/:id/edit" element={<InvoiceFormPage mode="edit" />} />
        <Route path="/invoices/:id/preview" element={<InvoicePreviewPage />} />

        <Route path="/quotes" element={<QuotesPage />} />
        <Route path="/quotes/new" element={<QuoteFormPage mode="create" />} />
        <Route path="/quotes/:id/edit" element={<QuoteFormPage mode="edit" />} />
        <Route path="/quotes/:id/preview" element={<QuotePreviewPage />} />

        <Route path="/clients" element={<ClientsPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/expenses" element={<ExpensesPage />} />
        <Route path="/recurring" element={<RecurringInvoicesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
