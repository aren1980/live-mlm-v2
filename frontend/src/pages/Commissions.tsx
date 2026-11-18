import { useState } from 'react';
import { Alert, Card, Select, Space, Table, Tag } from 'antd';
import { useQuery } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { commissionApi } from '@/api/commission';
import type { Commission } from '@/types/entities';
import { CommissionStatus, CommissionType } from '@/types/enums';
import { formatDateTime, formatMoney, formatPv } from '@/utils/format';
import { COMMISSION_STATUS_LABELS, COMMISSION_TYPE_LABELS } from '@/utils/labels';

const STATUS_COLORS: Record<CommissionStatus, string> = {
  [CommissionStatus.PENDING]: 'default',
  [CommissionStatus.FROZEN]: 'orange',
  [CommissionStatus.SETTLED]: 'green',
  [CommissionStatus.WITHDRAWN]: 'blue',
  [CommissionStatus.REFUNDED]: 'red',
};

const STATUS_OPTIONS = Object.values(CommissionStatus).map((value) => ({
  value,
  label: COMMISSION_STATUS_LABELS[value],
}));

/** 我的佣金：佣金明细列表（类型/金额/状态）。 */
export default function Commissions() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState<CommissionStatus | undefined>();

  const query = useQuery({
    queryKey: ['commissions', { page, pageSize, status }],
    queryFn: () => commissionApi.list({ page, pageSize, status }),
    retry: false,
  });

  const columns: TableProps<Commission>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: '订单号', dataIndex: 'orderId', width: 100, align: 'right' },
    {
      title: '类型',
      dataIndex: 'type',
      width: 120,
      render: (value: CommissionType) => COMMISSION_TYPE_LABELS[value] ?? value,
    },
    {
      title: '金额',
      dataIndex: 'amount',
      width: 120,
      align: 'right',
      render: (value: string) => `¥${formatMoney(value)}`,
    },
    { title: '比例', dataIndex: 'rate', width: 90, align: 'right' },
    { title: 'PV', dataIndex: 'pv', width: 80, align: 'right', render: (v: number) => formatPv(v) },
    { title: '层级', dataIndex: 'level', width: 80, align: 'right' },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: CommissionStatus) => (
        <Tag color={STATUS_COLORS[value]}>{COMMISSION_STATUS_LABELS[value] ?? value}</Tag>
      ),
    },
    {
      title: '结算时间',
      dataIndex: 'settledAt',
      width: 170,
      render: (value: string | null) => formatDateTime(value),
    },
  ];

  return (
    <Card title="我的佣金">
      <Space style={{ marginBottom: 16 }}>
        <Select
          placeholder="状态"
          allowClear
          style={{ width: 140 }}
          options={STATUS_OPTIONS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
      </Space>

      {query.isError ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="佣金明细接口暂未接入"
          description="后端一期尚未暴露 GET /commissions，页面已按契约预留筛选与分页，接口就绪后自动展示数据。"
        />
      ) : null}

      <Table<Commission>
        rowKey="id"
        loading={query.isPending}
        columns={columns}
        dataSource={query.data?.items ?? []}
        scroll={{ x: 900 }}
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
