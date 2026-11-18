import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { App, Button, Card, Form, Input, Space, Typography } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { referralApi } from '@/api/referral';
import { useAuthStore } from '@/store/auth.store';
import type { RegisterPayload } from '@/types/api';

const { Title, Text } = Typography;

interface RegisterFormValues {
  username: string;
  phone?: string;
  email?: string;
  password: string;
  confirmPassword: string;
  referrerCode?: string;
}

/** 注册页：含邀请码字段（可选），成功后自动登录。 */
export default function Register() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [form] = Form.useForm<RegisterFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [checkingCode, setCheckingCode] = useState(false);
  const [referrerInfo, setReferrerInfo] = useState<string | null>(null);

  const registerMutation = useMutation({
    mutationFn: (payload: RegisterPayload) => authApi.register(payload),
    onSuccess: (result) => {
      setAuth(result.accessToken, result.user);
      message.success('注册成功，已自动登录');
      navigate('/dashboard', { replace: true });
    },
    onError: (err: Error) => {
      message.error(err.message);
    },
  });

  const onFinish = (values: RegisterFormValues): void => {
    setSubmitting(true);
    const payload: RegisterPayload = {
      username: values.username,
      phone: values.phone?.trim() || undefined,
      email: values.email?.trim() || undefined,
      password: values.password,
      referrerCode: values.referrerCode?.trim() || undefined,
    };
    registerMutation.mutate(payload, { onSettled: () => setSubmitting(false) });
  };

  const onCheckReferrer = async (): Promise<void> => {
    const code = form.getFieldValue('referrerCode')?.trim();
    if (!code) {
      message.warning('请先输入邀请码');
      return;
    }
    setCheckingCode(true);
    try {
      const result = await referralApi.checkCode(code);
      if (result.valid && result.referrer) {
        setReferrerInfo(`推荐人：${result.referrer.username}`);
        message.success('邀请码有效');
      } else {
        setReferrerInfo(null);
        message.error('邀请码无效');
      }
    } catch (err) {
      setReferrerInfo(null);
      message.error(err instanceof Error ? err.message : '校验失败');
    } finally {
      setCheckingCode(false);
    }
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
      <Card style={{ width: 440, maxWidth: '100%' }}>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ textAlign: 'center' }}>
            <Title level={3} style={{ marginBottom: 4 }}>
              注册新账户
            </Title>
            <Text type="secondary">填写信息并绑定推荐人邀请码</Text>
          </div>

          <Form<RegisterFormValues> form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
            <Form.Item
              name="username"
              label="用户名"
              rules={[{ required: true, message: '请输入用户名' }, { min: 3, max: 64, message: '长度 3-64 位' }]}
            >
              <Input placeholder="登录用户名" autoComplete="username" />
            </Form.Item>
            <Form.Item
              name="phone"
              label="手机号（可选）"
              rules={[{ pattern: /^1\d{10}$/, message: '手机号格式不正确' }]}
            >
              <Input placeholder="11 位手机号" autoComplete="tel" />
            </Form.Item>
            <Form.Item name="email" label="邮箱（可选）" rules={[{ type: 'email', message: '邮箱格式不正确' }]}>
              <Input placeholder="example@mail.com" autoComplete="email" />
            </Form.Item>
            <Form.Item
              name="password"
              label="密码"
              rules={[{ required: true, message: '请输入密码' }, { min: 6, max: 72, message: '长度 6-72 位' }]}
            >
              <Input.Password placeholder="密码" autoComplete="new-password" />
            </Form.Item>
            <Form.Item
              name="confirmPassword"
              label="确认密码"
              dependencies={['password']}
              rules={[
                { required: true, message: '请再次输入密码' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('password') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error('两次输入的密码不一致'));
                  },
                }),
              ]}
            >
              <Input.Password placeholder="再次输入密码" autoComplete="new-password" />
            </Form.Item>
            <Form.Item
              name="referrerCode"
              label="邀请码（可选）"
              rules={[{ min: 4, max: 16, message: '邀请码长度 4-16 位' }]}
              extra={referrerInfo ?? undefined}
            >
              <Space.Compact style={{ width: '100%' }}>
                <Input placeholder="推荐人邀请码" />
                <Button onClick={onCheckReferrer} loading={checkingCode}>
                  校验
                </Button>
              </Space.Compact>
            </Form.Item>
            <Form.Item style={{ marginBottom: 0 }}>
              <Button type="primary" htmlType="submit" block loading={submitting}>
                注册并登录
              </Button>
            </Form.Item>
          </Form>

          <div style={{ textAlign: 'center' }}>
            <Text type="secondary">
              已有账户？<Link to="/login">返回登录</Link>
            </Text>
          </div>
        </Space>
      </Card>
    </div>
  );
}
