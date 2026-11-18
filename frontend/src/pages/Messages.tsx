import { useState, type ReactNode } from 'react';
import { App, Button, Card, Empty, List, Space, Tag, Typography } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { messageApi } from '@/api/message';
import type { Message } from '@/types/entities';
import { MessageType } from '@/types/enums';
import { formatDateTime } from '@/utils/format';
import { MESSAGE_TYPE_LABELS } from '@/utils/labels';

const { Text, Paragraph } = Typography;

/** 消息中心：列表 + 未读标记 + 单条已读 + 全部已读。 */
export default function Messages() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const listQuery = useQuery({
    queryKey: ['messages', { page, pageSize }],
    queryFn: () => messageApi.list({ page, pageSize }),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => messageApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const readAllMutation = useMutation({
    mutationFn: () => messageApi.readAll(),
    onSuccess: () => {
      message.success('已全部标记为已读');
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const renderItem = (item: Message): ReactNode => (
    <List.Item
      key={item.id}
      extra={
        <Space>
          <Tag color={item.type === MessageType.ANNOUNCEMENT ? 'blue' : 'default'}>
            {MESSAGE_TYPE_LABELS[item.type] ?? item.type}
          </Tag>
          {!item.isRead && (
            <Button size="small" type="primary" onClick={() => markReadMutation.mutate(item.id)}>
              标记已读
            </Button>
          )}
        </Space>
      }
    >
      <List.Item.Meta
        title={
          <Space>
            {!item.isRead && <Tag color="red">未读</Tag>}
            <Text strong={!item.isRead}>{item.title}</Text>
          </Space>
        }
        description={
          <>
            <Paragraph style={{ marginBottom: 8, color: item.isRead ? '#999' : undefined }}>
              {item.content}
            </Paragraph>
            <Text type="secondary">{formatDateTime(item.createdAt)}</Text>
          </>
        }
      />
    </List.Item>
  );

  return (
    <Card
      title={`消息中心${listQuery.data ? `（未读 ${listQuery.data.unreadCount}）` : ''}`}
      extra={
        <Button loading={readAllMutation.isPending} onClick={() => readAllMutation.mutate()}>
          全部已读
        </Button>
      }
    >
      <List<Message>
        loading={listQuery.isPending}
        dataSource={listQuery.data?.items ?? []}
        renderItem={renderItem}
        locale={{ emptyText: <Empty description="暂无消息" /> }}
        pagination={{
          current: page,
          pageSize,
          total: listQuery.data?.total ?? 0,
          showSizeChanger: true,
          onChange: (nextPage, nextPageSize) => {
            setPage(nextPage);
            setPageSize(nextPageSize);
          },
        }}
      />
    </Card>
  );
}
