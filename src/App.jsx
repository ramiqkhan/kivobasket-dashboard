import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Loading, ToastProvider } from './components/ui.jsx';
import { AuthProvider, useAuth } from './lib/auth.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import OrderDetailPage from './pages/OrderDetailPage.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import ProductsPage from './pages/ProductsPage.jsx';
import StockPage from './pages/StockPage.jsx';
import CatalogPage from './pages/CatalogPage.jsx';
import PromosPage from './pages/PromosPage.jsx';
import AreasPage from './pages/AreasPage.jsx';
import MessagesPage from './pages/MessagesPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

function Guard({ area, children }) {
  const { can } = useAuth();
  return can(area) ? children : <Navigate to="/orders" replace />;
}

function AppRoutes() {
  const { user, ready } = useAuth();
  if (!ready) return <Loading label="Starting…" />;
  if (!user)
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<Layout />}>
        <Route index element={<Navigate to={user.role === 'packer' ? '/orders' : '/overview'} replace />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:id" element={<OrderDetailPage />} />
        <Route path="overview" element={<Guard area="overview"><OverviewPage /></Guard>} />
        <Route path="products" element={<Guard area="products"><ProductsPage /></Guard>} />
        <Route path="stock" element={<Guard area="stock"><StockPage /></Guard>} />
        <Route path="catalog" element={<Guard area="catalog"><CatalogPage /></Guard>} />
        <Route path="promos" element={<Guard area="promos"><PromosPage /></Guard>} />
        <Route path="areas" element={<Guard area="areas"><AreasPage /></Guard>} />
        <Route path="messages" element={<Guard area="messages"><MessagesPage /></Guard>} />
        <Route path="settings" element={<Guard area="settings"><SettingsPage /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
