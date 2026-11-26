import { useState } from 'react';
import {
  App,
  Button,
  Card,
  DatePicker,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import type { Dayjs } from 'dayjs';
import { reportsApi } from '@/api/reports';
import type {
  CommissionReportRow,
  OrderReportRow,
  PerformanceReportRow,
} from '@/types/entities';
import {
  CommissionStatus,
  CommissionType,
  Level,
  OrderStatus,
} from '@/types/enums';
import { formatDateTime, formatMoney, formatPv } from '@/utils/format';
import {
  COMMISSION_STATUS_LABELS,
  COMMISSION_TYPE_LABELS,
  LEVEL_LABELS,
  ORDER_STATUS_LABELS,
} from '@/utils/labels';

const ORDER_STATUS_OPTIONS = Object.values(OrderStatus).map((value) => ({
  value,
  label: ORDER_STATUS_LABELS[value],
}));
const COMMISSION_STATUS_OPTIONS = Object.values(CommissionStatus).map((value) => ({
  value,
  label: COMMISSION_STATUS_LABELS[value],
}));
const COMMISSION_TYPE_OPTIONS = Object.values(CommissionType).map((value) => ({
  value,
  label: COMMISSION_TYPE_LABELS[value],
}));

type Range = [string, string] | null;

/** 从 RangePicker 的 dayjs 值转成 YYYY-MM-DD 字符串对。 */
function toRange(values: [Dayjs | null, Dayjs | null] | null): Range {
  if (!values || !values[0] || !values[1]) {
    return null;
  }
  return [values[0].format('YYYY-MM-DD'), values[1].format('YYYY-MM-DD')];
}

/** 订单报表 Tab。 */
function OrderReport() {
  const { message } = App.useApp();
  const [range, setRange] = useState<Range>(null);
  const [status, setStatus] = useState<OrderStatus | undefined>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const params = {
    from: range?.[0],
    to: range?.[1],
    status,
    page,
    pageSize,
  };
  const query = useQuery({
    queryKey: ['admin', 'reports', 'orders', params],
    queryFn: () => reportsApi.orderReport(params),
  });

  const handleExport = async (): Promise<void> => {
    try {
      await reportsApi.exportOrderReport({ from: range?.[0], to: range?.[1], status });
      message.success('订单报表已导出');
    } catch (err) {
      message.error((err as Error)?.message ?? '导出失败');
    }
  };

  const columns: TableProps<OrderReportRow>['columns'] = [
    { title: '订单号', dataIndex: 'orderNo', width: 220, ellipsis: true },
    { title: '用户名', dataIndex: 'username', width: 120 },
    { title: '商品', dataIndex: 'productName', width: 150, ellipsis: true },
    { title: '数量', dataIndex: 'quantity', width: 70, align: 'right' },
    { title: '单价', dataIndex: 'unitPrice', width: 100, align: 'right', render: (v: string) => `¥${formatMoney(v)}` },
    { title: '总额', dataIndex: 'totalAmount', width: 110, align: 'right', render: (v: string) => `¥${formatMoney(v)}` },
    { title: 'PV', dataIndex: 'totalPv', width: 80, align: 'right', render: (v: number) => formatPv(v) },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (v: OrderStatus) => <Tag>{ORDER_STATUS_LABELS[v] ?? v}</Tag>,
    },
    { title: '订单时间', dataIndex: 'orderTime', width: 170, render: (v: string | null) => formatDateTime(v) },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <DatePicker.RangePicker
          onChange={(values) => {
            setRange(toRange(values));
            setPage(1);
          }}
        />
        <Select
          placeholder="状态"
          allowClear
          style={{ width: 130 }}
          options={ORDER_STATUS_OPTIONS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <Button icon={<DownloadOutlined />} onClick={handleExport}>
          导出 CSV
        </Button>
      </Space>

      <Table<OrderReportRow>
        rowKey="orderNo"
        loading={query.isPending}
        columns={columns}
        dataSource={query.data?.items ?? []}
        scroll={{ x: 1200 }}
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
    </div>
  );
}

/** 佣金报表 Tab。 */
function CommissionReport() {
  const { message } = App.useApp();
  const [range, setRange] = useState<Range>(null);
  const [type, setType] = useState<CommissionType | undefined>();
  const [status, setStatus] = useState<CommissionStatus | undefined>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const params = { from: range?.[0], to: range?.[1], type, status, page, pageSize };
  const query = useQuery({
    queryKey: ['admin', 'reports', 'commissions', params],
    queryFn: () => reportsApi.commissionReport(params),
  });

  const handleExport = async (): Promise<void> => {
    try {
      await reportsApi.exportCommissionReport({ from: range?.[0], to: range?.[1], type, status });
      message.success('佣金报表已导出');
    } catch (err) {
      message.error((err as Error)?.message ?? '导出失败');
    }
  };

  const columns: TableProps<CommissionReportRow>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: '订单ID', dataIndex: 'orderId', width: 90, align: 'right' },
    { title: '受益人', dataIndex: 'beneficiaryUsername', width: 120 },
    { title: '下单人', dataIndex: 'payerUsername', width: 120 },
    { title: '类型', dataIndex: 'type', width: 110, render: (v: CommissionType) => COMMISSION_TYPE_LABELS[v] ?? v },
    { title: '金额', dataIndex: 'amount', width: 110, align: 'right', render: (v: string) => `¥${formatMoney(v)}` },
    { title: '比例', dataIndex: 'rate', width: 90, align: 'right' },
    { title: 'PV', dataIndex: 'pv', width: 80, align: 'right', render: (v: number) => formatPv(v) },
    { title: '层级', dataIndex: 'level', width: 70, align: 'right' },
    { title: '状态', dataIndex: 'status', width: 100, render: (v: CommissionStatus) => COMMISSION_STATUS_LABELS[v] ?? v },
    { title: '结算时间', dataIndex: 'settledAt', width: 170, render: (v: string | null) => formatDateTime(v) },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <DatePicker.RangePicker
          onChange={(values) => {
            setRange(toRange(values));
            setPage(1);
          }}
        />
        <Select
          placeholder="类型"
          allowClear
          style={{ width: 140 }}
          options={COMMISSION_TYPE_OPTIONS}
          value={type}
          onChange={(value) => {
            setType(value);
            setPage(1);
          }}
        />
        <Select
          placeholder="状态"
          allowClear
          style={{ width: 130 }}
          options={COMMISSION_STATUS_OPTIONS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <Button icon={<DownloadOutlined />} onClick={handleExport}>
          导出 CSV
        </Button>
      </Space>

      <Table<CommissionReportRow>
        rowKey="id"
        loading={query.isPending}
        columns={columns}
        dataSource={query.data?.items ?? []}
        scroll={{ x: 1200 }}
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
    </div>
  );
}

/** 业绩报表 Tab。 */
function PerformanceReport() {
  const { message } = App.useApp();
  const [range, setRange] = useState<Range>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const params = { from: range?.[0], to: range?.[1], page, pageSize };
  const query = useQuery({
    queryKey: ['admin', 'reports', 'performance', params],
    queryFn: () => reportsApi.performanceReport(params),
  });

  const handleExport = async (): Promise<void> => {
    try {
      await reportsApi.exportPerformanceReport({ from: range?.[0], to: range?.[1] });
      message.success('业绩报表已导出');
    } catch (err) {
      message.error((err as Error)?.message ?? '导出失败');
    }
  };

  const columns: TableProps<PerformanceReportRow>['columns'] = [
    { title: '用户ID', dataIndex: 'userId', width: 90, align: 'right' },
    { title: '用户名', dataIndex: 'username', width: 130 },
    {
      title: '职级',
      dataIndex: 'level',
      width: 120,
      render: (v: Level) => LEVEL_LABELS[v] ?? v,
    },
    { title: '订单数', dataIndex: 'orderCount', width: 90, align: 'right' },
    { title: '销售额', dataIndex: 'salesAmount', width: 120, align: 'right', render: (v: string) => `¥${formatMoney(v)}` },
    { title: 'PV', dataIndex: 'pv', width: 100, align: 'right', render: (v: number) => formatPv(v) },
    { title: '佣金', dataIndex: 'commissionAmount', width: 120, align: 'right', render: (v: string) => `¥${formatMoney(v)}` },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <DatePicker.RangePicker
          onChange={(values) => {
            setRange(toRange(values));
            setPage(1);
          }}
        />
        <Button icon={<DownloadOutlined />} onClick={handleExport}>
          导出 CSV
        </Button>
      </Space>

      <Table<PerformanceReportRow>
        rowKey="userId"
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
    </div>
  );
}

/** 报表中心：订单 / 佣金 / 业绩三类报表 + CSV 导出。 */
export default function AdminReports() {
  return (
    <Card title="报表中心">
      <Tabs
        defaultActiveKey="orders"
        items={[
          { key: 'orders', label: '订单报表', children: <OrderReport /> },
          { key: 'commissions', label: '佣金报表', children: <CommissionReport /> },
          { key: 'performance', label: '业绩报表', children: <PerformanceReport /> },
        ]}
      />
    </Card>
  );
}
