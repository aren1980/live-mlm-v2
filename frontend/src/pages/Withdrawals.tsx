import { useState } from 'react';
import {
  App,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Table,
  Tag,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { withdrawalApi, type ApplyWithdrawalPayload } from '@/api/withdrawal';
import type { Withdrawal } from '@/types/entities';
import { WithdrawalMethod, WithdrawalStatus } from '@/types/enums';
import { formatDateTime, formatMoney } from '@/utils/format';
import { WITHDRAWAL_METHOD_LABELS, WITHDRAWAL_STATUS_LABELS } from '@/utils/labels';

interface WithdrawalFormValues {
  amount: string;
  method: WithdrawalMethod;
  accountInfo?: string;
}

const STATUS_COLORS: Record<WithdrawalStatus, string> = {
  [WithdrawalStatus.PENDING]: 'orange',
  [WithdrawalStatus.APPROVED]: 'blue',
  [WithdrawalStatus.REJECTED]: 'red',
  [WithdrawalStatus.PAID]: 'green',
};

const METHOD_OPTIONS = Object.values(WithdrawalMethod).map((value) => ({
  value,
  label: WITHDRAWAL_METHOD_LABELS[value],
}));

/** 提现：申请提现 + 提现记录列表。 */
export default function Withdrawals() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm<WithdrawalFormValues>();

  const query = useQuery({
    queryKey: ['withdrawals', { page, pageSize }],
    queryFn: () => withdrawalApi.list({ page, pageSize }),
  });

  const applyMutation = useMutation({
    mutationFn: (values: WithdrawalFormValues) => {
      const payload: ApplyWithdrawalPayload = {
        amount: values.amount,
        method: values.method,
        accountInfo: values.accountInfo?.trim() || undefined,
      };
      return withdrawalApi.apply(payload);
    },
    onSuccess: (result) => {
      message.success(
        `提现申请已提交：手续费 ¥${formatMoney(result.fee)}，实到 ¥${formatMoney(result.netAmount)}`,
      );
      setModalOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['withdrawals'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const openApply = (): void => {
    form.resetFields();
    form.setFieldsValue({ method: WithdrawalMethod.BANK });
    setModalOpen(true);
  };

  const handleSubmit = (): void => {
    form.validateFields().then((values) => applyMutation.mutate(values));
  };

  const columns: TableProps<Withdrawal>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    {
      title: '金额',
      dataIndex: 'amount',
      width: 120,
      align: 'right',
      render: (value: string) => `¥${formatMoney(value)}`,
    },
    {
      title: '扣减前余额',
      dataIndex: 'balanceBefore',
      width: 130,
      align: 'right',
      render: (value: string | null) => `¥${formatMoney(value)}`,
    },
    {
      title: '扣减后余额',
      dataIndex: 'balanceAfter',
      width: 130,
      align: 'right',
      render: (value: string | null) => `¥${formatMoney(value)}`,
    },
    {
      title: '方式',
      dataIndex: 'method',
      width: 100,
      render: (value: WithdrawalMethod) => WITHDRAWAL_METHOD_LABELS[value] ?? value,
    },
    { title: '收款账号', dataIndex: 'accountInfo', width: 160, ellipsis: true, render: (v: string | null) => v ?? '-' },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: WithdrawalStatus) => (
        <Tag color={STATUS_COLORS[value]}>{WITHDRAWAL_STATUS_LABELS[value] ?? value}</Tag>
      ),
    },
    {
      title: '申请时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: '审核时间',
      dataIndex: 'reviewedAt',
      width: 170,
      render: (value: string | null) => formatDateTime(value),
    },
  ];

  return (
    <Card
      title="提现记录"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openApply}>
          申请提现
        </Button>
      }
    >
      <Table<Withdrawal>
        rowKey="id"
        loading={query.isPending}
        columns={columns}
        dataSource={query.data?.items ?? []}
        scroll={{ x: 1100 }}
        pagination={{
          current: page,
          pageSize,
          total: query.data?.total ?? 0,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
          onChange: (nextPage, nextPageSize) => {
            setPage(nextPage);
            setPageSize(nextPageSize);
          },
        }}
      />

      <Modal
        title="申请提现"
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={applyMutation.isPending}
      >
        <Form<WithdrawalFormValues> form={form} layout="vertical">
          <Form.Item
            name="amount"
            label="提现金额"
            rules={[
              { required: true, message: '请输入提现金额' },
              { pattern: /^\d+(\.\d{1,2})?$/, message: '金额最多两位小数' },
            ]}
          >
            <InputNumber style={{ width: '100%' }} min={0} precision={2} stringMode placeholder="0.00" />
          </Form.Item>
          <Form.Item name="method" label="提现方式" rules={[{ required: true }]}>
            <Select options={METHOD_OPTIONS} />
          </Form.Item>
          <Form.Item name="accountInfo" label="收款账号（可选）">
            <Input placeholder="银行卡号 / 微信 / 支付宝账号" maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
