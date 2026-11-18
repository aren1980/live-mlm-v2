import { useState } from 'react';
import {
  App,
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { adminApi, type AdminUpdateUserPayload } from '@/api/admin';
import type { AdminUserItem } from '@/types/entities';
import { Level, UserRole, UserStatus } from '@/types/enums';
import { formatDateTime, formatMoney, formatPv } from '@/utils/format';
import { LEVEL_LABELS, USER_ROLE_LABELS, USER_STATUS_LABELS } from '@/utils/labels';

const STATUS_COLORS: Record<UserStatus, string> = {
  [UserStatus.ACTIVE]: 'green',
  [UserStatus.FROZEN]: 'orange',
  [UserStatus.BLACKLISTED]: 'red',
};

const ROLE_COLORS: Record<UserRole, string> = {
  [UserRole.MEMBER]: 'default',
  [UserRole.DISTRIBUTOR]: 'blue',
  [UserRole.ADMIN]: 'red',
};

const ROLE_OPTIONS = Object.values(UserRole).map((value) => ({
  value,
  label: USER_ROLE_LABELS[value],
}));
const LEVEL_OPTIONS = Object.values(Level).map((value) => ({ value, label: LEVEL_LABELS[value] }));
const STATUS_OPTIONS = Object.values(UserStatus).map((value) => ({
  value,
  label: USER_STATUS_LABELS[value],
}));

interface EditFormValues {
  status: UserStatus;
  level: Level;
  remark?: string;
}

/** 会员管理：列表（搜索/筛选）+ 详情抽屉 + 编辑（封禁/职级/备注）。 */
export default function AdminUsers() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [role, setRole] = useState<UserRole | undefined>();
  const [level, setLevel] = useState<Level | undefined>();
  const [status, setStatus] = useState<UserStatus | undefined>();

  const [detailId, setDetailId] = useState<number | null>(null);
  const [editing, setEditing] = useState<AdminUserItem | null>(null);
  const [form] = Form.useForm<EditFormValues>();

  const listQuery = useQuery({
    queryKey: ['admin', 'users', { page, pageSize, keyword, role, level, status }],
    queryFn: () =>
      adminApi.listUsers({ page, pageSize, keyword: keyword || undefined, role, level, status }),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'user', detailId],
    queryFn: () => adminApi.getUser(detailId as number),
    enabled: detailId !== null,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: AdminUpdateUserPayload }) =>
      adminApi.updateUser(id, payload),
    onSuccess: () => {
      message.success('会员信息已更新');
      setEditing(null);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'user'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const openEdit = (record: AdminUserItem): void => {
    setEditing(record);
    form.setFieldsValue({
      status: record.status,
      level: record.level,
      remark: record.remark ?? '',
    });
  };

  const handleSubmit = (): void => {
    form.validateFields().then((values) => {
      if (!editing) return;
      const payload: AdminUpdateUserPayload = {
        status: values.status,
        level: values.level,
        remark: values.remark?.trim() || '',
      };
      updateMutation.mutate({ id: editing.id, payload });
    });
  };

  const columns: TableProps<AdminUserItem>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: '用户名', dataIndex: 'username', width: 130 },
    { title: '手机号', dataIndex: 'phone', width: 130, render: (v: string | null) => v ?? '-' },
    {
      title: '角色',
      dataIndex: 'role',
      width: 100,
      render: (value: UserRole) => (
        <Tag color={ROLE_COLORS[value]}>{USER_ROLE_LABELS[value] ?? value}</Tag>
      ),
    },
    {
      title: '职级',
      dataIndex: 'level',
      width: 110,
      render: (value: Level) => <Tag color="geekblue">{LEVEL_LABELS[value] ?? value}</Tag>,
    },
    {
      title: '累计 PV',
      dataIndex: 'pvTotal',
      width: 90,
      align: 'right',
      render: (v: number) => formatPv(v),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (value: UserStatus) => (
        <Tag color={STATUS_COLORS[value]}>{USER_STATUS_LABELS[value] ?? value}</Tag>
      ),
    },
    { title: '邀请码', dataIndex: 'referralCode', width: 110 },
    {
      title: '注册时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      render: (_: unknown, record: AdminUserItem) => (
        <Space>
          <Button size="small" onClick={() => setDetailId(record.id)}>
            详情
          </Button>
          <Button size="small" type="primary" onClick={() => openEdit(record)}>
            编辑
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Card title="会员管理">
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
        <Select
          placeholder="角色"
          allowClear
          style={{ width: 130 }}
          options={ROLE_OPTIONS}
          value={role}
          onChange={(value) => {
            setRole(value);
            setPage(1);
          }}
        />
        <Select
          placeholder="职级"
          allowClear
          style={{ width: 150 }}
          options={LEVEL_OPTIONS}
          value={level}
          onChange={(value) => {
            setLevel(value);
            setPage(1);
          }}
        />
        <Select
          placeholder="状态"
          allowClear
          style={{ width: 130 }}
          options={STATUS_OPTIONS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
      </Space>

      {listQuery.isError ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="会员列表加载失败"
          description={(listQuery.error as Error)?.message ?? '请稍后重试'}
        />
      ) : null}

      <Table<AdminUserItem>
        rowKey="id"
        loading={listQuery.isPending}
        columns={columns}
        dataSource={listQuery.data?.items ?? []}
        scroll={{ x: 1100 }}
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

      <Drawer
        title="会员详情"
        width={560}
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        destroyOnClose
      >
        {detailQuery.isPending ? (
          <div style={{ textAlign: 'center', padding: 32 }}>加载中…</div>
        ) : detailQuery.data ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={2} bordered size="small" title="基本信息">
              <Descriptions.Item label="ID">{detailQuery.data.user.id}</Descriptions.Item>
              <Descriptions.Item label="用户名">{detailQuery.data.user.username}</Descriptions.Item>
              <Descriptions.Item label="手机号">{detailQuery.data.user.phone ?? '-'}</Descriptions.Item>
              <Descriptions.Item label="邮箱">{detailQuery.data.user.email ?? '-'}</Descriptions.Item>
              <Descriptions.Item label="角色">
                {USER_ROLE_LABELS[detailQuery.data.user.role]}
              </Descriptions.Item>
              <Descriptions.Item label="职级">
                {LEVEL_LABELS[detailQuery.data.user.level]}
              </Descriptions.Item>
              <Descriptions.Item label="累计 PV">
                {formatPv(detailQuery.data.user.pvTotal)}
              </Descriptions.Item>
              <Descriptions.Item label="状态">
                {USER_STATUS_LABELS[detailQuery.data.user.status]}
              </Descriptions.Item>
              <Descriptions.Item label="邀请码">
                {detailQuery.data.user.referralCode}
              </Descriptions.Item>
              <Descriptions.Item label="备注">
                {detailQuery.data.user.remark || '-'}
              </Descriptions.Item>
            </Descriptions>

            <Descriptions column={2} bordered size="small" title="钱包">
              <Descriptions.Item label="可提现余额">
                ¥{formatMoney(detailQuery.data.wallet?.balance)}
              </Descriptions.Item>
              <Descriptions.Item label="冻结金额">
                ¥{formatMoney(detailQuery.data.wallet?.frozenBalance)}
              </Descriptions.Item>
              <Descriptions.Item label="累计佣金">
                ¥{formatMoney(detailQuery.data.wallet?.totalEarned)}
              </Descriptions.Item>
              <Descriptions.Item label="累计提现">
                ¥{formatMoney(detailQuery.data.wallet?.totalWithdrawn)}
              </Descriptions.Item>
            </Descriptions>

            <Descriptions column={1} bordered size="small" title="推荐关系">
              <Descriptions.Item label="直接推荐人">
                {detailQuery.data.referrer
                  ? `${detailQuery.data.referrer.username}（${detailQuery.data.referrer.referralCode}）`
                  : '无'}
              </Descriptions.Item>
              <Descriptions.Item label="上级链">
                {detailQuery.data.ancestors.length > 0
                  ? detailQuery.data.ancestors
                      .map((a) => `L${a.depth} ${a.username}`)
                      .join(' ← ')
                  : '无'}
              </Descriptions.Item>
              <Descriptions.Item label="团队规模">
                直推 {detailQuery.data.team.directCount} 人 / 两级共 {detailQuery.data.team.teamSize} 人
              </Descriptions.Item>
            </Descriptions>
          </Space>
        ) : (
          <div style={{ textAlign: 'center', padding: 32 }}>加载失败</div>
        )}
      </Drawer>

      <Modal
        title={`编辑会员${editing ? `：${editing.username}` : ''}`}
        open={editing !== null}
        onOk={handleSubmit}
        onCancel={() => setEditing(null)}
        confirmLoading={updateMutation.isPending}
        destroyOnClose
      >
        <Form<EditFormValues> form={form} layout="vertical">
          <Form.Item name="status" label="状态" rules={[{ required: true }]}>
            <Select options={STATUS_OPTIONS} />
          </Form.Item>
          <Form.Item name="level" label="职级" rules={[{ required: true }]}>
            <Select options={LEVEL_OPTIONS} />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} maxLength={500} placeholder="运营备注（可选）" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
