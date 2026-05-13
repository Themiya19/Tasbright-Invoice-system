import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, FilePlus, Users, Sparkles, FileSignature,
  Receipt, RotateCw, BarChart3, Settings, LogOut, Menu, X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile drawer whenever you navigate
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-brand-teal/15 text-brand-navy' : 'text-slate-600 hover:bg-slate-100'
    }`;

  const Sidebar = (
    <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
      <div className="px-3 py-2 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Main</div>
      <NavLink to="/" end className={linkClass}><LayoutDashboard size={17} /> Dashboard</NavLink>
      <NavLink to="/reports" className={linkClass}><BarChart3 size={17} /> Reports</NavLink>

      <div className="px-3 pt-3 pb-2 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Sales</div>
      <NavLink to="/invoices/new" className={linkClass}><FilePlus size={17} /> New Invoice</NavLink>
      <NavLink to="/quotes" className={linkClass}><FileSignature size={17} /> Quotes</NavLink>
      <NavLink to="/recurring" className={linkClass}><RotateCw size={17} /> Recurring</NavLink>

      <div className="px-3 pt-3 pb-2 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Data</div>
      <NavLink to="/clients" className={linkClass}><Users size={17} /> Clients</NavLink>
      <NavLink to="/services" className={linkClass}><Sparkles size={17} /> Services</NavLink>
      <NavLink to="/expenses" className={linkClass}><Receipt size={17} /> Expenses</NavLink>

      <div className="px-3 pt-3 pb-2 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Account</div>
      <NavLink to="/settings" className={linkClass}><Settings size={17} /> Settings</NavLink>
    </nav>
  );

  const SidebarHeader = (
    <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-brand-teal to-brand-tealDark flex items-center justify-center text-white font-bold">tB</div>
        <div>
          <div className="font-bold text-brand-navy leading-tight">Tasbright</div>
          <div className="text-xs text-slate-500">Cleaning Services</div>
        </div>
      </div>
      <button
        onClick={() => setMobileOpen(false)}
        className="md:hidden text-slate-400 hover:text-slate-700"
        aria-label="Close menu"
      >
        <X size={20} />
      </button>
    </div>
  );

  const SidebarFooter = (
    <div className="p-3 border-t border-slate-200">
      <div className="px-2 pb-2">
        <div className="text-xs text-slate-500">Signed in as</div>
        <div className="text-sm font-medium text-slate-800 truncate">{user?.email}</div>
      </div>
      <button
        onClick={handleLogout}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100"
      >
        <LogOut size={16} /> Logout
      </button>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-brand-bg">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 bg-white border-r border-slate-200 flex-col">
        {SidebarHeader}
        {Sidebar}
        {SidebarFooter}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-white shadow-xl flex flex-col animate-slide-in">
            {SidebarHeader}
            {Sidebar}
            {SidebarFooter}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-x-hidden">
        {/* Mobile topbar */}
        <header className="md:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-gradient-to-br from-brand-teal to-brand-tealDark flex items-center justify-center text-white text-xs font-bold">tB</div>
            <span className="font-semibold text-brand-navy text-sm">Tasbright</span>
          </div>
          <div className="w-8" />
        </header>

        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
