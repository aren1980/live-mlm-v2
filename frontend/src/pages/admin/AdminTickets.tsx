import { useState } from 'react';
import {
  App,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Input,
  InputNumber,
  List,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { ticketApi } from '@/api/ticket';
import type { Ticket, TicketReply } from '@/types/entities';
import { TicketPriority, TicketStatus } from '@/types/enums';
import { formatDateTime } from '@/utils/format';
import {
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  USER_ROLE_LABELS,
} from '@/utils/labels';

const { Text, Paragraph } = Typography;

const STATUS_COLORS: Record<TicketStatus, string> = {
  [TicketStatus.OPEN]: 'orange',
  [TicketStatus.PROCESSING]: 'blue',
  [TicketStatus.CLOSED]: 'default',
};

const PRIORITY_COLORS: Record<TicketPriority, string> = {
  [TicketPriority.LOW]: 'default',
  [TicketPriority.MEDIUM]: 'blue',
  [TicketPriority.HIGH]: 'red',
};

const STATUS_OPTIONS = Object.values(TicketStatus).map((value) => ({
  value,
  label: TICKET_STATUS_LABELS[value],
}));
const PRIORITY_OPTIONS = Object.values(TicketPriority).map((value) => ({
  value,
  label: TICKET_PRIORITY_LABELS[value],
}));

/** 客服工单管理（admin）：全部工单 + 状态筛选 + 回复/关闭。 */
export default function AdminTickets() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState<TicketStatus | undefined>();
  const [priority, setPriority] = useState<TicketPriority | undefined>();
  const [userId, setUserId] = useState<number | undefined>();
  const [detailId, setDetailId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');

  const listQuery = useQuery({
    queryKey: ['admin', 'tickets', { page, pageSize, status, priority, userId }],
    queryFn: () => ticketApi.adminList({ page, pageSize, status, priority, userId }),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'ticket', detailId],
    queryFn: () => ticketApi.get(detailId as number),
    enabled: detailId !== null,
  });

  const invalidate = (): void => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'tickets'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'ticket', detailId] });
  };

  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: number; nextStatus: TicketStatus }) =>
      ticketApi.updateStatus(id, { status: nextStatus }),
    onSuccess: () => {
      message.success('工单状态已更新');
      invalidate();
    },
    onError: (err: Error) => message.error(err.message),
  });

  const replyMutation = useMutation({
    mutationFn: () => ticketApi.adminReply(detailId as number, { content: replyText }),
    onSuccess: () => {
      message.success('回复成功');
      setReplyText('');
      invalidate();
    },
    onError: (err: Error) => message.error(err.message),
  });

  const columns: TableProps<Ticket>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: '用户ID', dataIndex: 'userId', width: 90 },
    { title: '主题', dataIndex: 'subject', ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: TicketStatus) => (
        <Tag color={STATUS_COLORS[value]}>{TICKET_STATUS_LABELS[value] ?? value}</Tag>
      ),
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      width: 90,
      render: (value: TicketPriority) => (
        <Tag color={PRIORITY_COLORS[value]}>{TICKET_PRIORITY_LABELS[value] ?? value}</Tag>
      ),
    },
    {
      title: '提交时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: '操作',
      key: 'actions',
      width: 90,
      render: (_: unknown, record: Ticket) => (
        <Button size="small" type="primary" onClick={() => setDetailId(record.id)}>
          处理
        </Button>
      ),
    },
  ];

  return (
    <Card title="客服工单">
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
          placeholder="优先级"
          allowClear
          style={{ width: 120 }}
          options={PRIORITY_OPTIONS}
          value={priority}
          onChange={(value) => {
            setPriority(value);
            setPage(1);
          }}
        />
        <InputNumber
          placeholder="用户 ID"
          min={1}
          precision={0}
          style={{ width: 140 }}
          value={userId}
          onChange={(value) => {
            setUserId(value ?? undefined);
            setPage(1);
          }}
        />
      </Space>

      <Table<Ticket>
        rowKey="id"
        loading={listQuery.isPending}
        columns={columns}
        dataSource={listQuery.data?.items ?? []}
        scroll={{ x: 800 }}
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
        title={detailQuery.data ? `工单 #${detailQuery.data.ticket.id}` : '工单详情'}
        width={560}
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        destroyOnClose
      >
        {detailQuery.isPending ? (
          <div style={{ textAlign: 'center', padding: 32 }}>加载中…</div>
        ) : detailQuery.data ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="主题" span={2}>
                {detailQuery.data.ticket.subject}
              </Descriptions.Item>
              <Descriptions.Item label="提交用户">#{detailQuery.data.ticket.userId}</Descriptions.Item>
              <Descriptions.Item label="优先级">
                <Tag color={PRIORITY_COLORS[detailQuery.data.ticket.priority]}>
                  {TICKET_PRIORITY_LABELS[detailQuery.data.ticket.priority]}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="提交时间" span={2}>
                {formatDateTime(detailQuery.data.ticket.createdAt)}
              </Descriptions.Item>
              <Descriptions.Item label="问题描述" span={2}>
                <Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>
                  {detailQuery.data.ticket.content}
                </Paragraph>
              </Descriptions.Item>
            </Descriptions>

            <Space>
              {detailQuery.data.ticket.status !== TicketStatus.PROCESSING ? (
                <Button
                  type="primary"
                  loading={statusMutation.isPending}
                  onClick={() =>
                    statusMutation.mutate({
                      id: detailQuery.data.ticket.id,
                      nextStatus: TicketStatus.PROCESSING,
                    })
                  }
                >
                  标记处理中
                </Button>
              ) : null}
              {detailQuery.data.ticket.status !== TicketStatus.CLOSED ? (
                <Button
                  danger
                  loading={statusMutation.isPending}
                  onClick={() =>
                    statusMutation.mutate({
                      id: detailQuery.data.ticket.id,
                      nextStatus: TicketStatus.CLOSED,
                    })
                  }
                >
                  关闭工单
                </Button>
              ) : null}
            </Space>

            <Text strong>沟通记录</Text>
            <List<TicketReply>
              dataSource={detailQuery.data.replies}
              locale={{ emptyText: <Empty description="暂无回复" /> }}
              renderItem={(reply) => (
                <List.Item key={reply.id}>
                  <List.Item.Meta
                    title={
                      <Space>
                        <Tag color={reply.replierRole === 'admin' ? 'red' : 'blue'}>
                          {USER_ROLE_LABELS[reply.replierRole] ?? reply.replierRole}
                        </Tag>
                        <Text type="secondary">ID {reply.replierId}</Text>
                      </Space>
                    }
                    description={
                      <>
                        <Paragraph style={{ marginBottom: 8, whiteSpace: 'pre-wrap' }}>
                          {reply.content}
                        </Paragraph>
                        <Text type="secondary">{formatDateTime(reply.createdAt)}</Text>
                      </>
                    }
                  />
                </List.Item>
              )}
            />

            {detailQuery.data.ticket.status !== TicketStatus.CLOSED ? (
              <Space.Compact style={{ width: '100%' }} direction="vertical">
                <Input.TextArea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="输入回复内容"
                  maxLength={5000}
                  showCount
                />
                <Button
                  type="primary"
                  style={{ marginTop: 8 }}
                  loading={replyMutation.isPending}
                  disabled={!replyText.trim()}
                  onClick={() => replyMutation.mutate()}
                >
                  发送回复
                </Button>
              </Space.Compact>
            ) : (
              <Text type="secondary">工单已关闭，无法继续回复。</Text>
            )}
          </Space>
        ) : (
          <div style={{ textAlign: 'center', padding: 32 }}>加载失败</div>
        )}
      </Drawer>
    </Card>
  );
}
