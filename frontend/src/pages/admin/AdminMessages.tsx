import { useState } from 'react';
import {
  App,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { messageApi, type CreateMessagePayload } from '@/api/message';
import type { Message } from '@/types/entities';
import { MessageType } from '@/types/enums';
import { formatDateTime } from '@/utils/format';
import { MESSAGE_TYPE_LABELS } from '@/utils/labels';

const TYPE_OPTIONS = Object.values(MessageType).map((value) => ({
  value,
  label: MESSAGE_TYPE_LABELS[value],
}));

interface FormValues {
  type: MessageType;
  title: string;
  content: string;
  userId?: number;
}

/** 消息公告管理（admin）：发布公告/通知 + 查看全部消息。 */
export default function AdminMessages() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<FormValues>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [filterType, setFilterType] = useState<MessageType | undefined>();
  const [filterUserId, setFilterUserId] = useState<number | undefined>();

  const listQuery = useQuery({
    queryKey: ['admin', 'messages', { page, pageSize, type: filterType, userId: filterUserId }],
    queryFn: () => messageApi.adminList({ page, pageSize, type: filterType, userId: filterUserId }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateMessagePayload) => messageApi.create(payload),
    onSuccess: () => {
      message.success('消息已发布');
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['admin', 'messages'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const handleSubmit = (): void => {
    form.validateFields().then((values) => {
      const payload: CreateMessagePayload = {
        type: values.type,
        title: values.title,
        content: values.content,
        userId: values.type === MessageType.NOTIFICATION ? values.userId : undefined,
      };
      createMutation.mutate(payload);
    });
  };

  const columns: TableProps<Message>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 80 },
    {
      title: '类型',
      dataIndex: 'type',
      width: 100,
      render: (value: MessageType) => (
        <Tag color={value === MessageType.ANNOUNCEMENT ? 'blue' : 'default'}>
          {MESSAGE_TYPE_LABELS[value] ?? value}
        </Tag>
      ),
    },
    { title: '接收用户', dataIndex: 'userId', width: 100, render: (v: number | null) => (v === null ? '全体' : v) },
    { title: '标题', dataIndex: 'title', ellipsis: true },
    {
      title: '已读',
      dataIndex: 'isRead',
      width: 80,
      render: (value: boolean) => (value ? <Tag color="green">已读</Tag> : <Tag color="red">未读</Tag>),
    },
    {
      title: '发布时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
  ];

  return (
    <Row gutter={16}>
      <Col xs={24} lg={10}>
        <Card title="发布消息" size="small" style={{ marginBottom: 16 }}>
          <Form<FormValues>
            form={form}
            layout="vertical"
            initialValues={{ type: MessageType.ANNOUNCEMENT }}
          >
            <Form.Item name="type" label="类型" rules={[{ required: true }]}>
              <Select options={TYPE_OPTIONS} />
            </Form.Item>
            <Form.Item name="title" label="标题" rules={[{ required: true, message: '请输入标题' }]}>
              <Input maxLength={255} placeholder="消息标题" />
            </Form.Item>
            <Form.Item
              noStyle
              shouldUpdate={(prev, next) => prev.type !== next.type}
            >
              {({ getFieldValue }) =>
                getFieldValue('type') === MessageType.NOTIFICATION ? (
                  <Form.Item
                    name="userId"
                    label="接收用户ID"
                    rules={[{ required: true, message: '请输入接收用户ID' }]}
                  >
                    <InputNumber min={1} precision={0} style={{ width: '100%' }} placeholder="用户ID" />
                  </Form.Item>
                ) : null
              }
            </Form.Item>
            <Form.Item name="content" label="内容" rules={[{ required: true, message: '请输入内容' }]}>
              <Input.TextArea rows={5} placeholder="消息内容" showCount maxLength={5000} />
            </Form.Item>
            <Button type="primary" loading={createMutation.isPending} onClick={handleSubmit}>
              发布
            </Button>
          </Form>
        </Card>
      </Col>

      <Col xs={24} lg={14}>
        <Card title="全部消息" size="small">
          <Space style={{ marginBottom: 16 }} wrap>
            <Select
              placeholder="类型"
              allowClear
              style={{ width: 120 }}
              options={TYPE_OPTIONS}
              value={filterType}
              onChange={(value) => {
                setFilterType(value);
                setPage(1);
              }}
            />
            <InputNumber
              placeholder="用户ID"
              min={1}
              precision={0}
              style={{ width: 140 }}
              value={filterUserId}
              onChange={(value) => {
                setFilterUserId(value ?? undefined);
                setPage(1);
              }}
            />
          </Space>
          <Table<Message>
            rowKey="id"
            size="small"
            loading={listQuery.isPending}
            columns={columns}
            dataSource={listQuery.data?.items ?? []}
            scroll={{ x: 700 }}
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
      </Col>
    </Row>
  );
}
