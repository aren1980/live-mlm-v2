import { useState } from 'react';
import {
  App,
  Alert,
  Button,
  Card,
  Col,
  InputNumber,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { commissionApi } from '@/api/commission';
import type { AdminCommissionItem } from '@/types/entities';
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
const TYPE_OPTIONS = Object.values(CommissionType).map((value) => ({
  value,
  label: COMMISSION_TYPE_LABELS[value],
}));

/** 佣金发放管理：汇总卡片 + 全部佣金列表（筛选）+ 冻结佣金手动解冻。 */
export default function AdminCommissions() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState<CommissionStatus | undefined>();
  const [type, setType] = useState<CommissionType | undefined>();
  const [beneficiaryId, setBeneficiaryId] = useState<number | undefined>();

  const listQuery = useQuery({
    queryKey: ['admin', 'commissions', { page, pageSize, status, type, beneficiaryId }],
    queryFn: () =>
      commissionApi.adminList({
        page,
        pageSize,
        status,
        type,
        beneficiaryId: beneficiaryId || undefined,
      }),
  });

  const statsQuery = useQuery({
    queryKey: ['admin', 'commissions', 'stats'],
    queryFn: commissionApi.stats,
  });

  const releaseMutation = useMutation({
    mutationFn: (id: number) => commissionApi.release(id),
    onSuccess: () => {
      message.success('佣金已解冻发放');
      queryClient.invalidateQueries({ queryKey: ['admin', 'commissions'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const stats = statsQuery.data;
  const statCards = [
    { title: '已发放佣金', value: stats ? formatMoney(stats.totalReleased) : '0.00', color: '#3f8600' },
    { title: '冻结中', value: stats ? formatMoney(stats.totalFrozen) : '0.00', color: '#fa8c16' },
    { title: '待入账', value: stats ? formatMoney(stats.totalPending) : '0.00', color: '#8c8c8c' },
    { title: '已退款', value: stats ? formatMoney(stats.totalRefunded) : '0.00', color: '#cf1322' },
  ];

  const columns: TableProps<AdminCommissionItem>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    {
      title: '受益人',
      key: 'beneficiary',
      width: 130,
      render: (_: unknown, record) =>
        record.beneficiary ? `${record.beneficiary.username}（#${record.beneficiaryId}）` : `#${record.beneficiaryId}`,
    },
    {
      title: '下单人',
      key: 'payer',
      width: 130,
      render: (_: unknown, record) =>
        record.payer ? `${record.payer.username}（#${record.payerId}）` : `#${record.payerId}`,
    },
    {
      title: '类型',
      dataIndex: 'type',
      width: 110,
      render: (value: CommissionType) => COMMISSION_TYPE_LABELS[value] ?? value,
    },
    {
      title: '金额',
      dataIndex: 'amount',
      width: 110,
      align: 'right',
      render: (value: string) => `¥${formatMoney(value)}`,
    },
    { title: '比例', dataIndex: 'rate', width: 90, align: 'right' },
    { title: 'PV', dataIndex: 'pv', width: 80, align: 'right', render: (v: number) => formatPv(v) },
    { title: '层级', dataIndex: 'level', width: 70, align: 'right' },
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
    {
      title: '操作',
      key: 'actions',
      width: 100,
      render: (_: unknown, record) =>
        record.status === CommissionStatus.FROZEN ? (
          <Popconfirm
            title="确认提前解冻并发放该笔佣金？"
            onConfirm={() => releaseMutation.mutate(record.id)}
          >
            <Button size="small" type="primary" loading={releaseMutation.isPending}>
              解冻
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Row gutter={[16, 16]}>
        {statCards.map((card) => (
          <Col xs={12} sm={12} md={6} key={card.title}>
            <Card>
              <Statistic
                title={card.title}
                value={card.value}
                prefix="¥"
                valueStyle={{ fontSize: 22, color: card.color }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Card title="佣金记录">
        <Space style={{ marginBottom: 16 }} wrap>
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
          <Select
            placeholder="类型"
            allowClear
            style={{ width: 140 }}
            options={TYPE_OPTIONS}
            value={type}
            onChange={(value) => {
              setType(value);
              setPage(1);
            }}
          />
          <InputNumber
            placeholder="受益人 ID"
            min={1}
            precision={0}
            style={{ width: 140 }}
            value={beneficiaryId}
            onChange={(value) => {
              setBeneficiaryId(value ?? undefined);
              setPage(1);
            }}
          />
        </Space>

        {listQuery.isError ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message="佣金列表加载失败"
            description={(listQuery.error as Error)?.message ?? '请稍后重试'}
          />
        ) : null}

        <Table<AdminCommissionItem>
          rowKey="id"
          loading={listQuery.isPending}
          columns={columns}
          dataSource={listQuery.data?.items ?? []}
          scroll={{ x: 1200 }}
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
      </Card>
    </Space>
  );
}
