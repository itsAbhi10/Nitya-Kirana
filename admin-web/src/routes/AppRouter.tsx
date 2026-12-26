import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from '../features/auth/LoginPage';
import { CataloguePage } from '../features/catalogue/CataloguePage';
import { CustomersListPage } from '../features/customers/CustomersListPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { OrdersListPage } from '../features/orders/OrdersListPage';
import { ShopDetailPage } from '../features/shops/ShopDetailPage';
import { ShopsListPage } from '../features/shops/ShopsListPage';
import { AppShellLayout } from '../layouts/AppShellLayout';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppShellLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/shops" element={<ShopsListPage />} />
          <Route path="/shops/:id" element={<ShopDetailPage />} />
          <Route path="/customers" element={<CustomersListPage />} />
          <Route path="/catalogue" element={<CataloguePage />} />
          <Route path="/orders" element={<OrdersListPage />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
