import { useState } from 'react';
import { Card, Col, Row, Select, Space, Statistic, Table, Tag } from 'antd';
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

/** 钱包页：余额卡片 + 收支流水列表 + 方向筛选。 */
export default function Wallet() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [type, setType] = useState<WalletTransactionType | undefined>();

  const walletQuery = useQuery({
    queryKey: ['wallet', 'me'],
    queryFn: walletApi.me,
  });

  const transactionsQuery = useQuery({
    queryKey: ['wallet', 'transactions', { page, pageSize, type }],
    queryFn: () => walletApi.transactions({ page, pageSize, type }),
  });

  const columns: TableProps<WalletTransaction>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 80 },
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
    {
      title: '时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Row gutter={16}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="可提现余额"
              value={Number(walletQuery.data?.balance ?? 0)}
              precision={2}
              prefix="¥"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="冻结金额"
              value={Number(walletQuery.data?.frozenBalance ?? 0)}
              precision={2}
              prefix="¥"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="累计佣金"
              value={Number(walletQuery.data?.totalEarned ?? 0)}
              precision={2}
              prefix="¥"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="累计提现"
              value={Number(walletQuery.data?.totalWithdrawn ?? 0)}
              precision={2}
              prefix="¥"
            />
          </Card>
        </Col>
      </Row>

      <Card title="收支流水">
        <Space style={{ marginBottom: 16 }}>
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
          loading={transactionsQuery.isPending}
          columns={columns}
          dataSource={transactionsQuery.data?.items ?? []}
          scroll={{ x: 760 }}
          pagination={{
            current: page,
            pageSize,
            total: transactionsQuery.data?.total ?? 0,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setPageSize(nextPageSize);
            },
          }}
        />
      </Card>
    </Space>
  );
}
