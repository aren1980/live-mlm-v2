import { useState } from 'react';
import { Card, InputNumber, Select, Space, Table, Tag } from 'antd';
import { useQuery } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { walletApi } from '@/api/wallet';
import type { WalletTransaction } from '@/types/entities';
import { WalletTransactionType } from '@/types/enums';
import { formatDateTime, formatMoney } from '@/utils/format';
import { WALLET_TRANSACTION_TYPE_LABELS } from '@/utils/labels';

const TYPE_OPTIONS = Object.values(WalletTransactionType).map((value) => ({
  value,
  label: WALLET_TRANSACTION_TYPE_LABELS[value],
}));

/** 钱包流水查询（admin）：按用户/方向筛选，查看全部收支流水。 */
export default function AdminWalletTransactions() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [userId, setUserId] = useState<number | undefined>();
  const [type, setType] = useState<WalletTransactionType | undefined>();

  const query = useQuery({
    queryKey: ['admin', 'wallet', 'transactions', { page, pageSize, userId, type }],
    queryFn: () => walletApi.adminTransactions({ page, pageSize, userId, type }),
  });

  const columns: TableProps<WalletTransaction>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 80 },
    { title: '用户ID', dataIndex: 'userId', width: 90, align: 'right' },
    {
      title: '方向',
      dataIndex: 'type',
      width: 90,
      render: (value: WalletTransactionType) => (
        <Tag color={value === WalletTransactionType.CREDIT ? 'green' : 'red'}>
          {WALLET_TRANSACTION_TYPE_LABELS[value] ?? value}
        </Tag>
      ),
    },
    {
      title: '金额',
      dataIndex: 'amount',
      width: 130,
      align: 'right',
      render: (value: string, record) => (
        <span style={{ color: record.type === WalletTransactionType.CREDIT ? '#389e0d' : '#cf1322' }}>
          {record.type === WalletTransactionType.CREDIT ? '+' : '-'}¥{formatMoney(value)}
        </span>
      ),
    },
    {
      title: '变动后余额',
      dataIndex: 'balanceAfter',
      width: 130,
      align: 'right',
      render: (value: string) => `¥${formatMoney(value)}`,
    },
    { title: '说明', dataIndex: 'reason', ellipsis: true },
    { title: '关联类型', dataIndex: 'refType', width: 110, render: (v: string | null) => v ?? '-' },
    { title: '关联ID', dataIndex: 'refId', width: 90, align: 'right', render: (v: number | null) => v ?? '-' },
    {
      title: '时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
  ];

  return (
    <Card title="钱包流水查询">
      <Space style={{ marginBottom: 16 }} wrap>
        <InputNumber
          placeholder="用户ID"
          min={1}
          precision={0}
          style={{ width: 140 }}
          value={userId}
          onChange={(value) => {
            setUserId(value ?? undefined);
            setPage(1);
          }}
        />
        <Select
          placeholder="方向"
          allowClear
          style={{ width: 130 }}
          options={TYPE_OPTIONS}
          value={type}
          onChange={(value) => {
            setType(value);
            setPage(1);
          }}
        />
      </Space>

      <Table<WalletTransaction>
        rowKey="id"
        loading={query.isPending}
        columns={columns}
        dataSource={query.data?.items ?? []}
        scroll={{ x: 1080 }}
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
    </Card>
  );
}
