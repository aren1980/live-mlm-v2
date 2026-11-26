import { useState } from 'react';
import {
  App,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Space,
  Switch,
  Table,
  Tag,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { configApi, type UpdateCommissionConfigPayload } from '@/api/config';
import type { BonusConfig, CommissionConfig } from '@/types/entities';
import { Level } from '@/types/enums';
import { LEVEL_LABELS } from '@/utils/labels';

/** 从 bonus config params 中安全读取字符串值。 */
function paramString(cfg: BonusConfig | undefined, key: string, fallback: string): string {
  const value = cfg?.params?.[key];
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback;
}

/** 从 bonus config params 中安全读取布尔值。 */
function paramBool(cfg: BonusConfig | undefined, key: string, fallback: boolean): boolean {
  const value = cfg?.params?.[key];
  return typeof value === 'boolean' ? value : fallback;
}

/** 从 bonus config params 中安全读取数值。 */
function paramNumber(cfg: BonusConfig | undefined, key: string, fallback: number): number {
  const value = cfg?.params?.[key];
  return typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : fallback;
}

interface LevelFormValues {
  name: string;
  directRate: string;
  indirectRate: string;
  pvRequirement: number;
  enabled: boolean;
}

/** 职级佣金配置（可编辑表格）。 */
function LevelConfigTable({ configs }: { configs: CommissionConfig[] }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<CommissionConfig | null>(null);
  const [form] = Form.useForm<LevelFormValues>();

  const mutation = useMutation({
    mutationFn: ({ level, payload }: { level: Level; payload: UpdateCommissionConfigPayload }) =>
      configApi.updateCommission(level, payload),
    onSuccess: () => {
      message.success('职级配置已保存');
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'configs'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const openEdit = (record: CommissionConfig): void => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      directRate: record.directRate,
      indirectRate: record.indirectRate,
      pvRequirement: record.pvRequirement,
      enabled: record.enabled,
    });
  };

  const handleSubmit = (): void => {
    form.validateFields().then((values) => {
      if (!editing) return;
      mutation.mutate({ level: editing.level, payload: values });
    });
  };

  const columns: TableProps<CommissionConfig>['columns'] = [
    {
      title: '职级',
      dataIndex: 'level',
      width: 120,
      render: (v: Level) => <Tag color="geekblue">{LEVEL_LABELS[v] ?? v}</Tag>,
    },
    { title: '名称', dataIndex: 'name', width: 160 },
    { title: '一级佣金比例', dataIndex: 'directRate', width: 120, align: 'right' },
    { title: '二级佣金比例', dataIndex: 'indirectRate', width: 120, align: 'right' },
    { title: '晋升 PV 门槛', dataIndex: 'pvRequirement', width: 120, align: 'right' },
    {
      title: '启用',
      dataIndex: 'enabled',
      width: 80,
      render: (v: boolean) => (v ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>),
    },
    {
      title: '操作',
      key: 'actions',
      width: 90,
      render: (_: unknown, record: CommissionConfig) => (
        <Button size="small" type="primary" onClick={() => openEdit(record)}>
          编辑
        </Button>
      ),
    },
  ];

  return (
    <Card title="职级佣金配置" style={{ marginBottom: 16 }}>
      <Table<CommissionConfig>
        rowKey="level"
        columns={columns}
        dataSource={configs}
        pagination={false}
        scroll={{ x: 820 }}
      />

      <Modal
        title={`编辑职级配置${editing ? `：${editing.level}` : ''}`}
        open={editing !== null}
        onOk={handleSubmit}
        onCancel={() => setEditing(null)}
        confirmLoading={mutation.isPending}
        destroyOnClose
      >
        <Form<LevelFormValues> form={form} layout="vertical">
          <Form.Item name="name" label="职级名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input maxLength={32} />
          </Form.Item>
          <Form.Item
            name="directRate"
            label="一级佣金比例"
            rules={[
              { required: true },
              { pattern: /^0(\.\d{1,4})?$/, message: '格式如 0.1000（0~1，最多 4 位小数）' },
            ]}
          >
            <Input placeholder="0.1000" />
          </Form.Item>
          <Form.Item
            name="indirectRate"
            label="二级佣金比例"
            rules={[
              { required: true },
              { pattern: /^0(\.\d{1,4})?$/, message: '格式如 0.0500（0~1，最多 4 位小数）' },
            ]}
          >
            <Input placeholder="0.0500" />
          </Form.Item>
          <Form.Item name="pvRequirement" label="晋升 PV 门槛" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} precision={0} />
          </Form.Item>
          <Form.Item name="enabled" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

/** 冷静期配置卡片。 */
function CooldownCard({ config }: { config: BonusConfig | undefined }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<{ days: number }>();

  const mutation = useMutation({
    mutationFn: (payload: { days: number }) =>
      configApi.updateBonus('cooldown', {
        params: { days: payload.days, description: '佣金冷静期天数（默认 7 天，可后台调整）' },
      }),
    onSuccess: () => {
      message.success('冷静期配置已保存');
      queryClient.invalidateQueries({ queryKey: ['admin', 'configs'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return (
    <Card title="佣金冷静期">
      <Form
        form={form}
        layout="inline"
        initialValues={{ days: paramNumber(config, 'days', 7) }}
        onFinish={(values) => mutation.mutate(values)}
      >
        <Form.Item name="days" label="冷静期天数" rules={[{ required: true }]}>
          <InputNumber min={0} precision={0} style={{ width: 120 }} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={mutation.isPending}>
            保存
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}

/** 提现参数配置卡片。 */
function WithdrawalCard({ config }: { config: BonusConfig | undefined }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<{ minAmount: string; feeRate: string; autoApprove: boolean }>();

  const mutation = useMutation({
    mutationFn: (values: { minAmount: string; feeRate: string; autoApprove: boolean }) =>
      configApi.updateBonus('withdrawal', {
        params: {
          minAmount: values.minAmount,
          feeRate: values.feeRate,
          autoApprove: values.autoApprove,
          description: '提现参数（最低提现额/手续费率/自动审核）',
        },
      }),
    onSuccess: () => {
      message.success('提现参数已保存');
      queryClient.invalidateQueries({ queryKey: ['admin', 'configs'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return (
    <Card title="提现参数">
      <Form
        form={form}
        layout="inline"
        initialValues={{
          minAmount: paramString(config, 'minAmount', '100.00'),
          feeRate: paramString(config, 'feeRate', '0.0100'),
          autoApprove: paramBool(config, 'autoApprove', false),
        }}
        onFinish={(values) => mutation.mutate(values)}
        style={{ rowGap: 12 }}
      >
        <Form.Item
          name="minAmount"
          label="最低提现额"
          rules={[{ required: true }, { pattern: /^\d+(\.\d{1,2})?$/, message: '金额最多两位小数' }]}
        >
          <Input style={{ width: 120 }} />
        </Form.Item>
        <Form.Item
          name="feeRate"
          label="手续费率"
          rules={[{ required: true }, { pattern: /^0(\.\d{1,4})?$/, message: '格式如 0.0100' }]}
        >
          <Input style={{ width: 110 }} />
        </Form.Item>
        <Form.Item name="autoApprove" label="自动审核" valuePropName="checked">
          <Switch />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={mutation.isPending}>
            保存
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}

/** 可选奖金配置卡片（对碰/管理）。 */
function BonusToggleCard({
  config,
  code,
  title,
  showCap,
}: {
  config: BonusConfig | undefined;
  code: string;
  title: string;
  showCap: boolean;
}) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<{ enabled: boolean; ratio: string; cap?: string }>();

  const mutation = useMutation({
    mutationFn: (values: { enabled: boolean; ratio: string; cap?: string }) => {
      const params: Record<string, unknown> = {
        ratio: values.ratio,
        description: config?.params?.description ?? title,
      };
      if (showCap) {
        params.cap = values.cap ?? '10000.00';
      }
      return configApi.updateBonus(code, { enabled: values.enabled, params });
    },
    onSuccess: () => {
      message.success(`${title}已保存`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'configs'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return (
    <Card title={title}>
      <Form
        form={form}
        layout="inline"
        initialValues={{
          enabled: config?.enabled ?? false,
          ratio: paramString(config, 'ratio', '0.0500'),
          cap: paramString(config, 'cap', '10000.00'),
        }}
        onFinish={(values) => mutation.mutate(values)}
        style={{ rowGap: 12 }}
      >
        <Form.Item name="enabled" label="启用" valuePropName="checked">
          <Switch />
        </Form.Item>
        <Form.Item
          name="ratio"
          label="比例"
          rules={[{ required: true }, { pattern: /^0(\.\d{1,4})?$/, message: '格式如 0.0500' }]}
        >
          <Input style={{ width: 110 }} />
        </Form.Item>
        {showCap ? (
          <Form.Item
            name="cap"
            label="封顶"
            rules={[{ required: true }, { pattern: /^\d+(\.\d{1,2})?$/, message: '金额最多两位小数' }]}
          >
            <Input style={{ width: 120 }} />
          </Form.Item>
        ) : null}
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={mutation.isPending}>
            保存
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}

/** 系统设置：职级佣金配置 + 奖金/参数配置。 */
export default function AdminSettings() {
  const query = useQuery({
    queryKey: ['admin', 'configs'],
    queryFn: configApi.getAll,
  });

  const configs = query.data;
  const findBonus = (code: string): BonusConfig | undefined =>
    configs?.bonusConfigs.find((b) => b.code === code);

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <LevelConfigTable configs={configs?.commissionConfigs ?? []} />
      <Card title="奖金与参数配置">
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <CooldownCard config={findBonus('cooldown')} />
          <WithdrawalCard config={findBonus('withdrawal')} />
          <BonusToggleCard config={findBonus('pairing')} code="pairing" title="对碰奖金" showCap />
          <BonusToggleCard config={findBonus('management')} code="management" title="管理奖金" showCap={false} />
        </Space>
      </Card>
    </Space>
  );
}
