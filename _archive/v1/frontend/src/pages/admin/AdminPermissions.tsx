import { useState } from 'react';
import {
  App,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { permissionApi, type CreateAdminPayload } from '@/api/permission';
import type { AdminAccountItem } from '@/types/entities';
import { UserStatus } from '@/types/enums';
import { formatDateTime } from '@/utils/format';
import { USER_STATUS_LABELS } from '@/utils/labels';

const STATUS_COLORS: Record<UserStatus, string> = {
  [UserStatus.ACTIVE]: 'green',
  [UserStatus.FROZEN]: 'orange',
  [UserStatus.BLACKLISTED]: 'red',
};

interface CreateFormValues {
  username: string;
  password: string;
  phone?: string;
}

interface ResetFormValues {
  password: string;
}

/** 权限管理：管理员账号列表 + 新增 + 启用/禁用 + 重置密码。 */
export default function AdminPermissions() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [createForm] = Form.useForm<CreateFormValues>();
  const [resetForm] = Form.useForm<ResetFormValues>();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [resetting, setResetting] = useState<AdminAccountItem | null>(null);

  const listQuery = useQuery({
    queryKey: ['admin', 'admins', { page, pageSize, keyword }],
    queryFn: () => permissionApi.listAdmins({ page, pageSize, keyword: keyword || undefined }),
  });

  const invalidate = (): void => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'admins'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateAdminPayload) => permissionApi.createAdmin(payload),
    onSuccess: () => {
      message.success('管理员已创建');
      setCreateOpen(false);
      createForm.resetFields();
      invalidate();
    },
    onError: (err: Error) => message.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: UserStatus }) =>
      permissionApi.updateAdminStatus(id, { status }),
    onSuccess: () => {
      message.success('状态已更新');
      invalidate();
    },
    onError: (err: Error) => message.error(err.message),
  });

  const resetMutation = useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) =>
      permissionApi.resetAdminPassword(id, { password }),
    onSuccess: () => {
      message.success('密码已重置');
      setResetting(null);
      resetForm.resetFields();
      invalidate();
    },
    onError: (err: Error) => message.error(err.message),
  });

  const handleCreate = (): void => {
    createForm.validateFields().then((values) => {
      createMutation.mutate(values);
    });
  };

  const handleReset = (): void => {
    resetForm.validateFields().then((values) => {
      if (resetting) {
        resetMutation.mutate({ id: resetting.id, password: values.password });
      }
    });
  };

  const columns: TableProps<AdminAccountItem>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: '用户名', dataIndex: 'username', width: 140 },
    { title: '手机号', dataIndex: 'phone', width: 140, render: (v: string | null) => v ?? '-' },
    { title: '邀请码', dataIndex: 'referralCode', width: 120 },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (value: UserStatus) => (
        <Tag color={STATUS_COLORS[value]}>{USER_STATUS_LABELS[value] ?? value}</Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      render: (_: unknown, record: AdminAccountItem) => (
        <Space>
          <Popconfirm
            title={record.status === UserStatus.ACTIVE ? '确定禁用该管理员？' : '确定启用该管理员？'}
            onConfirm={() =>
              statusMutation.mutate({
                id: record.id,
                status: record.status === UserStatus.ACTIVE ? UserStatus.FROZEN : UserStatus.ACTIVE,
              })
            }
          >
            <Button size="small" danger={record.status === UserStatus.ACTIVE}>
              {record.status === UserStatus.ACTIVE ? '禁用' : '启用'}
            </Button>
          </Popconfirm>
          <Button
            size="small"
            onClick={() => {
              setResetting(record);
              resetForm.resetFields();
            }}
          >
            重置密码
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Card title="权限管理">
      <Space style={{ marginBottom: 16 }} wrap>
        <Input.Search
          placeholder="搜索用户名 / 手机号"
          allowClear
          style={{ width: 220 }}
          onSearch={(value) => {
            setKeyword(value.trim());
            setPage(1);
          }}
        />
        <Button type="primary" onClick={() => setCreateOpen(true)}>
          新增管理员
        </Button>
      </Space>

      <Table<AdminAccountItem>
        rowKey="id"
        loading={listQuery.isPending}
        columns={columns}
        dataSource={listQuery.data?.items ?? []}
        scroll={{ x: 900 }}
        pagination={{
          current: page,
          pageSize,
          total: listQuery.data?.total ?? 0,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
          onChange: (nextPage, nextPageSize) => {
            setPage(nextPage);
            setPageSize(nextPageSize);
          },
        }}
      />

      <Modal
        title="新增管理员"
        open={createOpen}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        confirmLoading={createMutation.isPending}
        destroyOnClose
      >
        <Form<CreateFormValues> form={createForm} layout="vertical">
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, min: 3, max: 64, message: '请输入 3-64 位用户名' }]}
          >
            <Input maxLength={64} placeholder="登录用户名" />
          </Form.Item>
          <Form.Item
            name="password"
            label="初始密码"
            rules={[{ required: true, min: 6, max: 72, message: '密码至少 6 位' }]}
          >
            <Input.Password maxLength={72} placeholder="初始密码" />
          </Form.Item>
          <Form.Item name="phone" label="手机号（可选）" rules={[{ pattern: /^1\d{10}$/, message: '手机号格式不正确' }]}>
            <Input maxLength={20} placeholder="11 位手机号" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`重置密码${resetting ? `：${resetting.username}` : ''}`}
        open={resetting !== null}
        onOk={handleReset}
        onCancel={() => setResetting(null)}
        confirmLoading={resetMutation.isPending}
        destroyOnClose
      >
        <Form<ResetFormValues> form={resetForm} layout="vertical">
          <Form.Item
            name="password"
            label="新密码"
            rules={[{ required: true, min: 6, max: 72, message: '密码至少 6 位' }]}
          >
            <Input.Password maxLength={72} placeholder="新密码" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
