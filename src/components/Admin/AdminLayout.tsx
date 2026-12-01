import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LogOut,
  Menu,
  X,
  LayoutDashboard,
  MessageCircle,
  Users,
  Receipt,
  Shield,
  Package,
  Scale,
  Lock,
  ChevronLeft,
  ChevronRight,
  Banknote,
  Bell,
  MessageSquareQuote,
  Undo2,
  TrendingUp,
  Smartphone,
  Crown,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import Logo from '@/components/Logo';
import Seo from '@/components/Seo';
import { cn } from '@/lib/utils';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/auth/signin');
  };

  const navGroups: { label: string; items: { href: string; label: string; icon: LucideIcon }[] }[] = [
    {
      label: 'Pilotage',
      items: [{ href: '/admin', label: 'Tableau de bord', icon: LayoutDashboard }],
    },
    {
      label: 'Comptes',
      items: [
        { href: '/admin/users', label: 'Utilisateurs', icon: Users },
        { href: '/admin/kyc', label: 'Vérification KYC', icon: Shield },
        { href: '/admin/subscriptions', label: 'Abonnements', icon: Crown },
      ],
    },
    {
      label: 'Argent',
      items: [
        { href: '/admin/transactions', label: 'Transactions', icon: Receipt },
        { href: '/admin/orders', label: 'Commandes', icon: Package },
        { href: '/admin/escrow', label: 'Escrow', icon: Lock },
        { href: '/admin/withdrawals', label: 'Retraits', icon: Banknote },
        { href: '/admin/refunds', label: 'Remboursements', icon: Undo2 },
        { href: '/admin/exchange-rates', label: 'Taux de change', icon: TrendingUp },
      ],
    },
    {
      label: 'Risque',
      items: [
        { href: '/admin/disputes', label: 'Litiges', icon: Scale },
        { href: '/admin/support', label: 'Support', icon: MessageCircle },
        { href: '/admin/feedback', label: 'Feedback', icon: MessageSquareQuote },
      ],
    },
    {
      label: 'Messages',
      items: [
        { href: '/admin/notifications', label: 'Notifications', icon: Bell },
        { href: '/admin/whatsapp', label: 'WhatsApp', icon: Smartphone },
      ],
    },
  ];

  const renderNav = (onPick?: () => void, forceLabels = false) =>
    navGroups.map((group) => (
      <div key={group.label} className="mb-3">
        {(forceLabels || sidebarOpen) && (
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
            {group.label}
          </p>
        )}
        {group.items.map((item) => {
          const isActive = location.pathname === item.href;
          const Icon = item.icon;
          const showLabel = forceLabels || sidebarOpen;
          return (
            <button
              key={item.href}
              type="button"
              onClick={() => {
                navigate(item.href);
                onPick?.();
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive ? 'bg-white text-[#071a35]' : 'text-white/75 hover:bg-white/10 hover:text-white'
              )}
              title={!showLabel ? item.label : undefined}
            >
              <Icon className="h-5 w-5 flex-shrink-0" />
              {showLabel && <span>{item.label}</span>}
            </button>
          );
        })}
      </div>
    ));

  return (
    <div className="min-h-screen bg-[#eef3f9]">
      <Seo title="Admin" path="/admin" noIndex />
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'fixed left-0 top-0 z-40 hidden h-screen bg-[#071a35] text-white transition-all duration-300 lg:block',
          sidebarOpen ? 'w-64' : 'w-20'
        )}
      >
        <div className="flex h-full flex-col">
          {/* Logo Section */}
          <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-4">
            {sidebarOpen && <Logo to="/admin" variant="white" size="sm" />}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="h-8 w-8 text-white hover:bg-white/10 hover:text-white"
            >
              {sidebarOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>

          {/* Admin Badge */}
          <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-3">
            {renderNav()}
          </nav>

          {/* Logout Button — sticky footer */}
          <div className="shrink-0 border-t border-white/10 p-4">
            <Button
              onClick={handleLogout}
              variant="destructive"
              className={cn('w-full', !sidebarOpen && 'px-2')}
            >
              <LogOut className={cn('h-5 w-5', sidebarOpen && 'mr-2')} />
              {sidebarOpen && 'Déconnexion'}
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Menu Button */}
      <div className="fixed right-4 top-4 z-50 lg:hidden">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="bg-card shadow-lg"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 20 }}
              className="fixed left-0 top-0 z-50 h-screen w-64 bg-[#071a35] text-white lg:hidden"
            >
              <div className="flex h-full flex-col">
                <div className="flex h-20 shrink-0 items-center border-b border-white/10 px-4">
                  <Logo to="/admin" variant="white" size="sm" />
                </div>
                <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-3">
                  {renderNav(() => setMobileMenuOpen(false), true)}
                </nav>
                <div className="shrink-0 border-t border-white/10 p-4">
                  <Button onClick={handleLogout} variant="destructive" className="w-full">
                    <LogOut className="mr-2 h-5 w-5" />
                    Déconnexion
                  </Button>
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main
        className={cn(
          'min-h-screen transition-all duration-300',
          sidebarOpen ? 'lg:pl-64' : 'lg:pl-20'
        )}
      >
        <div className="container mx-auto p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
