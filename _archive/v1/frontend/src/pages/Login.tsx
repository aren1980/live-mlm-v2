import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { App, Button, Card, Form, Input, Space, Typography } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { useAuthStore } from '@/store/auth.store';
import type { LoginPayload } from '@/types/api';
import { UserRole } from '@/types/enums';

const { Title, Text } = Typography;

interface LoginFormValues {
  identifier: string;
  password: string;
}

/** 登录页：用户名/手机号 + 密码，成功后写入凭证并跳转。 */
export default function Login() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [submitting, setSubmitting] = useState(false);

  const mutation = useMutation({
    mutationFn: (payload: LoginPayload) => authApi.login(payload),
    onSuccess: (result) => {
      setAuth(result.accessToken, result.user);
      message.success(`欢迎回来，${result.user.username}`);
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      const defaultPath = result.user.role === UserRole.ADMIN ? '/admin/dashboard' : '/dashboard';
      navigate(from && from !== '/login' ? from : defaultPath, { replace: true });
    },
    onError: (err: Error) => {
      message.error(err.message);
    },
  });

  const onFinish = (values: LoginFormValues): void => {
    setSubmitting(true);
    mutation.mutate(values, {
      onSettled: () => setSubmitting(false),
    });
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #1677ff 0%, #0958d9 100%)',
        padding: 16,
      }}
    >
      <Card style={{ width: 400, maxWidth: '100%' }}>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ textAlign: 'center' }}>
            <Title level={3} style={{ marginBottom: 4 }}>
              MLM 分销系统
            </Title>
            <Text type="secondary">登录您的账户</Text>
          </div>

          <Form<LoginFormValues> layout="vertical" onFinish={onFinish} requiredMark={false}>
            <Form.Item
              name="identifier"
              label="用户名 / 手机号"
              rules={[{ required: true, message: '请输入用户名或手机号' }]}
            >
              <Input prefix={<UserOutlined />} placeholder="用户名或手机号" autoComplete="username" />
            </Form.Item>
            <Form.Item
              name="password"
              label="密码"
              rules={[{ required: true, message: '请输入密码' }, { min: 6, message: '密码至少 6 位' }]}
            >
              <Input.Password prefix={<LockOutlined />} placeholder="密码" autoComplete="current-password" />
            </Form.Item>
            <Form.Item style={{ marginBottom: 0 }}>
              <Button type="primary" htmlType="submit" block loading={submitting}>
                登录
              </Button>
            </Form.Item>
          </Form>

          <div style={{ textAlign: 'center' }}>
            <Text type="secondary">
              还没有账户？<Link to="/register">立即注册</Link>
            </Text>
          </div>
        </Space>
      </Card>
    </div>
  );
}
