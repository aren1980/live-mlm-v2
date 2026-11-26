import { useState } from 'react';
import {
  App,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  List,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { ticketApi, type CreateTicketPayload } from '@/api/ticket';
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

interface CreateFormValues {
  subject: string;
  content: string;
  priority: TicketPriority;
}

/** 会员客服工单：列表 + 新建 + 详情对话。 */
export default function Tickets() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<CreateFormValues>();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState<TicketStatus | undefined>();
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');

  const listQuery = useQuery({
    queryKey: ['tickets', { page, pageSize, status }],
    queryFn: () => ticketApi.list({ page, pageSize, status }),
  });

  const detailQuery = useQuery({
    queryKey: ['ticket', detailId],
    queryFn: () => ticketApi.get(detailId as number),
    enabled: detailId !== null,
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateTicketPayload) => ticketApi.create(payload),
    onSuccess: () => {
      message.success('工单已提交');
      setCreateOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const replyMutation = useMutation({
    mutationFn: () => ticketApi.reply(detailId as number, { content: replyText }),
    onSuccess: () => {
      message.success('回复成功');
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['ticket', detailId] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const handleCreate = (): void => {
    form.validateFields().then((values) => {
      createMutation.mutate(values);
    });
  };

  const columns: TableProps<Ticket>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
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
          查看
        </Button>
      ),
    },
  ];

  return (
    <Card
      title="客服工单"
      extra={
        <Button type="primary" onClick={() => setCreateOpen(true)}>
          新建工单
        </Button>
      }
    >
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
      </Space>

      <Table<Ticket>
        rowKey="id"
        loading={listQuery.isPending}
        columns={columns}
        dataSource={listQuery.data?.items ?? []}
        scroll={{ x: 720 }}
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

      <Modal
        title="新建工单"
        open={createOpen}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        confirmLoading={createMutation.isPending}
        destroyOnClose
      >
        <Form<CreateFormValues> form={form} layout="vertical" initialValues={{ priority: TicketPriority.MEDIUM }}>
          <Form.Item name="subject" label="主题" rules={[{ required: true, message: '请输入主题' }]}>
            <Input maxLength={255} placeholder="简要描述问题" />
          </Form.Item>
          <Form.Item name="priority" label="优先级" rules={[{ required: true }]}>
            <Select options={PRIORITY_OPTIONS} />
          </Form.Item>
          <Form.Item name="content" label="问题描述" rules={[{ required: true, message: '请输入问题描述' }]}>
            <Input.TextArea rows={5} placeholder="请详细描述您遇到的问题" showCount maxLength={5000} />
          </Form.Item>
        </Form>
      </Modal>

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
              <Descriptions.Item label="状态">
                <Tag color={STATUS_COLORS[detailQuery.data.ticket.status]}>
                  {TICKET_STATUS_LABELS[detailQuery.data.ticket.status]}
                </Tag>
              </Descriptions.Item>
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
