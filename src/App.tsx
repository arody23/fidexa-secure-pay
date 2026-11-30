import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { AppSecurityProvider } from "./contexts/AppSecurityContext";
import AppLockOverlay from "@/components/AppLockOverlay";
import NativeAppShell from "@/components/NativeAppShell";
import CookieConsent from "@/components/layout/CookieConsent";
import PwaInstallPrompt from "@/components/layout/PwaInstallPrompt";
import Dashboard from "./pages/Dashboard";
import NativeHomeRedirect from "./components/NativeHomeRedirect";
import NativeClientLinkGate from "./components/NativeClientLinkGate";
import { isNativeApp } from "./lib/native";
import CreatePaymentLink from "./pages/CreatePaymentLink";
import Orders from "./pages/Orders";
import Transactions from "./pages/Transactions";
import Notifications from "./pages/Notifications";
import ClientPayment from "./pages/ClientPayment";
import ClientOrder from "./pages/ClientOrder";
import PaymentRedirect from "./pages/PaymentRedirect";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import NewSubscriptions from "./pages/NewSubscriptions";
import SubscribeCheckout from "./pages/SubscribeCheckout";
import Withdrawal from "./pages/Withdrawal";
import KYC from "./pages/KYC";
import KYCSetup from "./pages/KYCSetup";
import Support from "./pages/Support";
import SecurityPrivacy from "./pages/SecurityPrivacy";
import NotFound from "./pages/NotFound";
import { ProtectedAdminRoute } from "./components/ProtectedAdminRoute";
import AdminDashboard from "./pages/Admin/Dashboard";
import AdminUsers from "./pages/Admin/Users";
import AdminTransactions from "./pages/Admin/AdminTransactions";
import AdminDisputes from "./pages/Admin/Disputes";
import AdminRefunds from "./pages/Admin/Refunds";
import AdminKYC from "./pages/Admin/KYC";
import AdminSupport from "./pages/Admin/Support";
import AdminOrders from "./pages/Admin/Orders";
import AdminEscrow from "./pages/Admin/EscrowMonitor";
import AdminWithdrawals from "./pages/Admin/Withdrawals";
import AdminNotifications from "./pages/Admin/MessageTemplates";
import AdminWhatsApp from "./pages/Admin/WhatsApp";
import AdminFeedback from "./pages/Admin/Feedback";
import AdminExchangeRates from "./pages/Admin/ExchangeRates";
import AdminSubscriptions from "./pages/Admin/Subscriptions";
import { ExchangeRatesProvider } from "./contexts/ExchangeRatesContext";
import ProviderOrders from "./pages/ProviderOrders";
import ProviderFeedback from "./pages/ProviderFeedback";
import PublicFeedback from "./pages/PublicFeedback";
import SignIn from "./pages/Auth/SignIn";
import SignUp from "./pages/Auth/SignUp";
import ForgotPassword from "./pages/Auth/ForgotPassword";
import ResetPassword from "./pages/Auth/ResetPassword";
import AuthCallback from "./pages/Auth/AuthCallback";
import PrivacyPolicy from "./pages/Legal/PrivacyPolicy";
import TermsOfService from "./pages/Legal/TermsOfService";
import CookiePolicy from "./pages/Legal/CookiePolicy";
import EscrowPolicy from "./pages/Legal/EscrowPolicy";
import RefundPolicy from "./pages/Legal/RefundPolicy";
import DisputePolicy from "./pages/Legal/DisputePolicy";
import KYCAMLPolicy from "./pages/Legal/KYCAMLPolicy";
import PrePaymentConditions from "./pages/Legal/PrePaymentConditions";
import ProviderRoute from "./components/ProviderRoute";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <AppSecurityProvider>
      <TooltipProvider>
        <NativeAppShell />
        <AppLockOverlay />
        <Toaster />
        <Sonner />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <ExchangeRatesProvider>
            {!isNativeApp() && <CookieConsent />}
            {!isNativeApp() && <PwaInstallPrompt />}
            <Routes>
            <Route path="/" element={<NativeHomeRedirect />} />
            <Route path="/auth/signin" element={<SignIn />} />
            <Route path="/auth/signup" element={<SignUp />} />
            <Route path="/auth/forgot-password" element={<ForgotPassword />} />
            <Route path="/auth/reset-password" element={<ResetPassword />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/legal/confidentialite" element={<PrivacyPolicy />} />
            <Route path="/legal/conditions" element={<TermsOfService />} />
            <Route path="/legal/cookies" element={<CookiePolicy />} />
            <Route path="/legal/paiement-securise" element={<EscrowPolicy />} />
            <Route path="/legal/remboursement" element={<RefundPolicy />} />
            <Route path="/legal/litiges" element={<DisputePolicy />} />
            <Route path="/legal/kyc-aml" element={<KYCAMLPolicy />} />
            <Route path="/legal/avant-paiement" element={<PrePaymentConditions />} />
            <Route path="/legal/terms" element={<TermsOfService />} />
            <Route path="/dashboard" element={<ProviderRoute />}>
              <Route index element={<Dashboard />} />
              <Route path="create-link" element={<CreatePaymentLink />} />
              <Route path="orders" element={<Orders />} />
              <Route path="active-orders" element={<ProviderOrders />} />
              <Route path="transactions" element={<Transactions />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<Settings />} />
              <Route path="kyc" element={<KYC />} />
              <Route path="kyc-setup" element={<KYCSetup />} />
              <Route path="subscriptions" element={<NewSubscriptions />} />
              <Route path="withdrawal" element={<Withdrawal />} />
              <Route path="support" element={<Support />} />
              <Route path="security" element={<SecurityPrivacy />} />
              <Route path="feedback" element={<ProviderFeedback />} />
            </Route>
          <Route path="/abonnement/paiement/:subscriptionId" element={<SubscribeCheckout />} />
          {/* Client journeys stay on the public web; Android opens them externally */}
          <Route path="/pay/:linkId" element={isNativeApp() ? <NativeClientLinkGate /> : <ClientPayment />} />
          <Route path="/order/:linkId" element={isNativeApp() ? <NativeClientLinkGate /> : <ClientOrder />} />
          <Route path="/avis/:audience" element={isNativeApp() ? <NativeClientLinkGate /> : <PublicFeedback />} />
          <Route path="/avis" element={isNativeApp() ? <NativeClientLinkGate /> : <PublicFeedback />} />
          <Route path="/admin" element={<ProtectedAdminRoute />}>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="transactions" element={<AdminTransactions />} />
            <Route path="disputes" element={<AdminDisputes />} />
            <Route path="refunds" element={<AdminRefunds />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="kyc" element={<AdminKYC />} />
            <Route path="support" element={<AdminSupport />} />
            <Route path="escrow" element={<AdminEscrow />} />
            <Route path="withdrawals" element={<AdminWithdrawals />} />
            <Route path="subscriptions" element={<AdminSubscriptions />} />
            <Route path="notifications" element={<AdminNotifications />} />
            <Route path="whatsapp" element={<AdminWhatsApp />} />
            <Route path="feedback" element={<AdminFeedback />} />
            <Route path="exchange-rates" element={<AdminExchangeRates />} />
            <Route path="dispute-resolution" element={<Navigate to="/admin/disputes" replace />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ExchangeRatesProvider>
      </BrowserRouter>
    </TooltipProvider>
    </AppSecurityProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
