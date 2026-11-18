import { useEffect, useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Badge, Button, Dropdown, Layout, Menu, Space, Tag, Typography } from 'antd';
import {
  AccountBookOutlined,
  BellOutlined,
  CustomerServiceOutlined,
  DashboardOutlined,
  LogoutOutlined,
  MoneyCollectOutlined,
  ProfileOutlined,
  ShoppingOutlined,
  TeamOutlined,
  UserOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { messageApi } from '@/api/message';
import { useAuthStore } from '@/store/auth.store';
import { LEVEL_LABELS, USER_ROLE_LABELS } from '@/utils/labels';

const { Sider, Header, Content } = Layout;
const { Text } = Typography;

const MENU_ITEMS = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: '/products', icon: <ShoppingOutlined />, label: '商品' },
  { key: '/orders', icon: <ProfileOutlined />, label: '我的订单' },
  { key: '/commissions', icon: <MoneyCollectOutlined />, label: '我的佣金' },
  { key: '/team', icon: <TeamOutlined />, label: '我的团队' },
  { key: '/withdrawals', icon: <AccountBookOutlined />, label: '提现' },
  { key: '/wallet', icon: <WalletOutlined />, label: '钱包' },
  { key: '/messages', icon: <BellOutlined />, label: '消息' },
  { key: '/tickets', icon: <CustomerServiceOutlined />, label: '客服工单' },
];

/** 主布局：侧边栏导航 + 顶栏（用户信息、退出），子路由经 Outlet 渲染。 */
export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);

  // 刷新后从 localStorage 恢复 token，但 user 仅存内存，需重新拉取一次资料。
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

  // 顶栏消息铃铛：轮询未读数（后台每 60s 刷新一次）。
  const unreadQuery = useQuery({
    queryKey: ['unread-count'],
    queryFn: messageApi.unreadCount,
    enabled: Boolean(token),
    refetchInterval: 60 * 1000,
  });

  const selectedKey = useMemo(() => {
    const match = MENU_ITEMS.find((item) => location.pathname.startsWith(item.key));
    return match?.key ?? '/dashboard';
  }, [location.pathname]);

  const handleLogout = (): void => {
    logout();
    navigate('/login', { replace: true });
  };

  const displayName = user?.username ?? '未登录';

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
          MLM 系统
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
          <Badge count={unreadQuery.data?.count ?? 0} size="small" style={{ marginRight: 20 }}>
            <Button
              type="text"
              aria-label="消息"
              icon={<BellOutlined />}
              onClick={() => navigate('/messages')}
            />
          </Badge>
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
        </Header>

        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
