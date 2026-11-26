import { useEffect, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { useAuthStore } from '@/store/auth.store';
import { UserRole } from '@/types/enums';
import MainLayout from '@/pages/MainLayout';
import AdminLayout from '@/pages/admin/AdminLayout';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import Dashboard from '@/pages/Dashboard';
import Products from '@/pages/Products';
import Orders from '@/pages/Orders';
import Commissions from '@/pages/Commissions';
import Team from '@/pages/Team';
import Withdrawals from '@/pages/Withdrawals';
import Wallet from '@/pages/Wallet';
import Messages from '@/pages/Messages';
import Tickets from '@/pages/Tickets';
import AdminDashboard from '@/pages/admin/AdminDashboard';
import AdminUsers from '@/pages/admin/AdminUsers';
import AdminNetwork from '@/pages/admin/AdminNetwork';
import AdminCommissions from '@/pages/admin/AdminCommissions';
import AdminReports from '@/pages/admin/AdminReports';
import AdminSettings from '@/pages/admin/AdminSettings';
import AdminWalletTransactions from '@/pages/admin/AdminWalletTransactions';
import AdminMessages from '@/pages/admin/AdminMessages';
import AdminPermissions from '@/pages/admin/AdminPermissions';
import AdminAuditLogs from '@/pages/admin/AdminAuditLogs';
import AdminTickets from '@/pages/admin/AdminTickets';

/** 登录守卫：未登录跳转 /login，并记录来源路径供登录后回跳。 */
function RequireAuth({ children }: { children: ReactNode }) {
  const token = useAuthStore((s) => s.token);
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <>{children}</>;
}

/** 管理员守卫：非 admin 跳转会员端仪表盘；刷新时先拉取用户资料再判断。 */
function RequireAdmin({ children }: { children: ReactNode }) {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const location = useLocation();

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: authApi.me,
    enabled: Boolean(token) && !user,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (meQuery.data) {
      setUser(meQuery.data);
    }
  }, [meQuery.data, setUser]);

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const current = user ?? meQuery.data;
  if (!current) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (current.role !== UserRole.ADMIN) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

/** 应用路由表。 */
export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  { path: '/register', element: <Register /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <MainLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'products', element: <Products /> },
      { path: 'orders', element: <Orders /> },
      { path: 'commissions', element: <Commissions /> },
      { path: 'team', element: <Team /> },
      { path: 'withdrawals', element: <Withdrawals /> },
      { path: 'wallet', element: <Wallet /> },
      { path: 'messages', element: <Messages /> },
      { path: 'tickets', element: <Tickets /> },
    ],
  },
  {
    path: '/admin',
    element: (
      <RequireAdmin>
        <AdminLayout />
      </RequireAdmin>
    ),
    children: [
      { index: true, element: <Navigate to="/admin/dashboard" replace /> },
      { path: 'dashboard', element: <AdminDashboard /> },
      { path: 'users', element: <AdminUsers /> },
      { path: 'network', element: <AdminNetwork /> },
      { path: 'commissions', element: <AdminCommissions /> },
      { path: 'reports', element: <AdminReports /> },
      { path: 'products', element: <Products /> },
      { path: 'wallet', element: <AdminWalletTransactions /> },
      { path: 'messages', element: <AdminMessages /> },
      { path: 'permissions', element: <AdminPermissions /> },
      { path: 'audit-logs', element: <AdminAuditLogs /> },
      { path: 'tickets', element: <AdminTickets /> },
      { path: 'settings', element: <AdminSettings /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
