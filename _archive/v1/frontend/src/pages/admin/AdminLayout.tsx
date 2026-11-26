import { useEffect, useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Button, Dropdown, Layout, Menu, Space, Tag, Typography } from 'antd';
import {
  ApartmentOutlined,
  BarChartOutlined,
  CustomerServiceOutlined,
  DashboardOutlined,
  HistoryOutlined,
  LogoutOutlined,
  MoneyCollectOutlined,
  NotificationOutlined,
  SafetyOutlined,
  SettingOutlined,
  ShopOutlined,
  ShoppingOutlined,
  TeamOutlined,
  UserOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { useAuthStore } from '@/store/auth.store';
import { LEVEL_LABELS, USER_ROLE_LABELS } from '@/utils/labels';

const { Sider, Header, Content } = Layout;
const { Text } = Typography;

const MENU_ITEMS = [
  { key: '/admin/dashboard', icon: <DashboardOutlined />, label: '数据看板' },
  { key: '/admin/users', icon: <TeamOutlined />, label: '会员管理' },
  { key: '/admin/network', icon: <ApartmentOutlined />, label: '网络管理' },
  { key: '/admin/commissions', icon: <MoneyCollectOutlined />, label: '佣金发放' },
  { key: '/admin/reports', icon: <BarChartOutlined />, label: '报表中心' },
  { key: '/admin/products', icon: <ShoppingOutlined />, label: '商品管理' },
  { key: '/admin/wallet', icon: <WalletOutlined />, label: '钱包流水' },
  { key: '/admin/messages', icon: <NotificationOutlined />, label: '消息公告' },
  { key: '/admin/tickets', icon: <CustomerServiceOutlined />, label: '客服工单' },
  { key: '/admin/permissions', icon: <SafetyOutlined />, label: '权限管理' },
  { key: '/admin/audit-logs', icon: <HistoryOutlined />, label: '操作日志' },
  { key: '/admin/settings', icon: <SettingOutlined />, label: '系统设置' },
];

/** 管理后台布局：独立侧边栏 + 顶栏（用户信息、返回会员端、退出）。 */
export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: authApi.me,
    enabled: Boolean(token),
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (meQuery.data) {
      setUser(meQuery.data);
    }
  }, [meQuery.data, setUser]);

  const selectedKey = useMemo(() => {
    const match = MENU_ITEMS.find((item) => location.pathname.startsWith(item.key));
    return match?.key ?? '/admin/dashboard';
  }, [location.pathname]);

  const handleLogout = (): void => {
    logout();
    navigate('/login', { replace: true });
  };

  const displayName = user?.username ?? '管理员';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider breakpoint="lg" collapsedWidth={64} theme="dark">
        <div
          style={{
            height: 56,
            margin: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontWeight: 600,
            fontSize: 16,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
          }}
        >
          MLM 管理后台
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={MENU_ITEMS}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>

      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
          }}
        >
          <Space size="middle">
            <Button icon={<ShopOutlined />} onClick={() => navigate('/dashboard')}>
              会员端
            </Button>
            <Dropdown
              menu={{
                items: [
                  {
                    key: 'logout',
                    icon: <LogoutOutlined />,
                    label: '退出登录',
                    onClick: handleLogout,
                  },
                ],
              }}
            >
              <Space style={{ cursor: 'pointer' }}>
                <Avatar size="small" icon={<UserOutlined />} style={{ background: '#1677ff' }} />
                <Text strong>{displayName}</Text>
                {user && (
                  <>
                    <Tag color="blue">{USER_ROLE_LABELS[user.role] ?? user.role}</Tag>
                    <Tag color="geekblue">{LEVEL_LABELS[user.level] ?? user.level}</Tag>
                  </>
                )}
                <Button type="text" size="small" icon={<LogoutOutlined />} onClick={handleLogout}>
                  退出
                </Button>
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
