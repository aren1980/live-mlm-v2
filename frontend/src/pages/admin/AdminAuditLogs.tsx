import { useState } from 'react';
import { Card, InputNumber, Select, Space, Table, Tag, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { permissionApi } from '@/api/permission';
import type { AuditLog } from '@/types/entities';
import { formatDateTime } from '@/utils/format';
import { AUDIT_ACTION_LABELS, AUDIT_MODULE_LABELS } from '@/utils/labels';

const { Text } = Typography;

const ACTION_OPTIONS = Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => ({ value, label }));
const MODULE_OPTIONS = Object.entries(AUDIT_MODULE_LABELS).map(([value, label]) => ({ value, label }));

/** 操作日志列表（admin）：分页 + adminId/action/module 筛选。 */
export default function AdminAuditLogs() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [adminId, setAdminId] = useState<number | undefined>();
  const [action, setAction] = useState<string | undefined>();
  const [module, setModule] = useState<string | undefined>();

  const listQuery = useQuery({
    queryKey: ['admin', 'audit-logs', { page, pageSize, adminId, action, module }],
    queryFn: () => permissionApi.listAuditLogs({ page, pageSize, adminId, action, module }),
  });

  const columns: TableProps<AuditLog>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 80 },
    {
      title: '操作人',
      key: 'admin',
      width: 160,
      render: (_: unknown, record: AuditLog) => (
        <Space>
          <Text>{record.adminName ?? '-'}</Text>
          <Text type="secondary">#{record.adminId}</Text>
        </Space>
      ),
    },
    {
      title: '动作',
      dataIndex: 'action',
      width: 130,
      render: (value: string) => (
        <Tag color="blue">{AUDIT_ACTION_LABELS[value] ?? value}</Tag>
      ),
    },
    {
      title: '模块',
      dataIndex: 'module',
      width: 110,
      render: (value: string) => (
        <Tag color="geekblue">{AUDIT_MODULE_LABELS[value] ?? value}</Tag>
      ),
    },
    { title: '说明', dataIndex: 'description', ellipsis: true },
    { title: 'IP', dataIndex: 'ip', width: 130, render: (v: string | null) => v ?? '-' },
    {
      title: '操作时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
  ];

  return (
    <Card title="操作日志">
      <Space style={{ marginBottom: 16 }} wrap>
        <InputNumber
          placeholder="操作人 ID"
          min={1}
          precision={0}
          style={{ width: 140 }}
          value={adminId}
          onChange={(value) => {
            setAdminId(value ?? undefined);
            setPage(1);
          }}
        />
        <Select
          placeholder="动作"
          allowClear
          style={{ width: 150 }}
          options={ACTION_OPTIONS}
          value={action}
          onChange={(value) => {
            setAction(value);
            setPage(1);
          }}
        />
        <Select
          placeholder="模块"
          allowClear
          style={{ width: 140 }}
          options={MODULE_OPTIONS}
          value={module}
          onChange={(value) => {
            setModule(value);
            setPage(1);
          }}
        />
      </Space>

      <Table<AuditLog>
        rowKey="id"
        loading={listQuery.isPending}
        columns={columns}
        dataSource={listQuery.data?.items ?? []}
        scroll={{ x: 1000 }}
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
  );
}
