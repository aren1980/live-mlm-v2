import { useMemo, useState } from 'react';
import {
  App,
  Button,
  Card,
  Form,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TableProps } from 'antd';
import { orderApi } from '@/api/order';
import { productApi } from '@/api/product';
import type { Order } from '@/types/entities';
import { OrderStatus, ProductStatus } from '@/types/enums';
import { formatDateTime, formatMoney, formatPv } from '@/utils/format';
import { ORDER_STATUS_LABELS } from '@/utils/labels';

interface OrderFormValues {
  productId: number;
  quantity: number;
}

const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'orange',
  [OrderStatus.PAID]: 'blue',
  [OrderStatus.SHIPPED]: 'cyan',
  [OrderStatus.COMPLETED]: 'green',
  [OrderStatus.CANCELLED]: 'default',
  [OrderStatus.REFUNDED]: 'red',
};

const STATUS_OPTIONS = Object.values(OrderStatus).map((value) => ({
  value,
  label: ORDER_STATUS_LABELS[value],
}));

/** 我的订单：下单、订单列表、状态流转（支付/确认收货/取消）。 */
export default function Orders() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState<OrderStatus | undefined>();

  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm<OrderFormValues>();

  const ordersQuery = useQuery({
    queryKey: ['orders', { page, pageSize, status }],
    queryFn: () => orderApi.list({ page, pageSize, status }),
  });

  // 拉取在售商品：既用于「下单」下拉，也用于订单商品名称映射。
  const productsQuery = useQuery({
    queryKey: ['products', 'on-sale'],
    queryFn: () => productApi.list({ page: 1, pageSize: 100, status: ProductStatus.ON_SALE }),
  });

  const productNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const product of productsQuery.data?.items ?? []) {
      map.set(product.id, product.name);
    }
    return map;
  }, [productsQuery.data]);

  const createMutation = useMutation({
    mutationFn: (values: OrderFormValues) => orderApi.create(values),
    onSuccess: () => {
      message.success('下单成功，请及时支付');
      setModalOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const actionMutation = useMutation({
    mutationFn: ({ action, id }: { action: 'pay' | 'complete' | 'cancel'; id: number }) => {
      if (action === 'pay') return orderApi.pay(id);
      if (action === 'complete') return orderApi.complete(id);
      return orderApi.cancel(id);
    },
    onSuccess: (order) => {
      message.success(`订单 ${order.orderNo} 状态已更新`);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const openCreate = (): void => {
    form.resetFields();
    form.setFieldsValue({ quantity: 1 });
    setModalOpen(true);
  };

  const handleSubmit = (): void => {
    form.validateFields().then((values) => createMutation.mutate(values));
  };

  const columns: TableProps<Order>['columns'] = [
    { title: '订单号', dataIndex: 'orderNo', width: 220, ellipsis: true },
    {
      title: '商品',
      dataIndex: 'productId',
      width: 160,
      ellipsis: true,
      render: (value: number) => productNameMap.get(value) ?? `#${value}`,
    },
    { title: '数量', dataIndex: 'quantity', width: 80, align: 'right' },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      width: 110,
      align: 'right',
      render: (value: string) => `¥${formatMoney(value)}`,
    },
    {
      title: '总额',
      dataIndex: 'totalAmount',
      width: 110,
      align: 'right',
      render: (value: string) => `¥${formatMoney(value)}`,
    },
    { title: 'PV', dataIndex: 'totalPv', width: 80, align: 'right', render: (v: number) => formatPv(v) },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: OrderStatus) => (
        <Tag color={ORDER_STATUS_COLORS[value]}>{ORDER_STATUS_LABELS[value] ?? value}</Tag>
      ),
    },
    {
      title: '支付时间',
      dataIndex: 'paidAt',
      width: 170,
      render: (value: string | null) => formatDateTime(value),
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      render: (_: unknown, record: Order) => (
        <Space>
          {record.status === OrderStatus.PENDING && (
            <>
              <Button size="small" type="primary" onClick={() => actionMutation.mutate({ action: 'pay', id: record.id })}>
                支付
              </Button>
              <Popconfirm
                title="确定取消该订单？"
                onConfirm={() => actionMutation.mutate({ action: 'cancel', id: record.id })}
              >
                <Button size="small" danger>
                  取消
                </Button>
              </Popconfirm>
            </>
          )}
          {record.status === OrderStatus.PAID && (
            <Popconfirm
              title="确认已收货？将触发佣金结算"
              onConfirm={() => actionMutation.mutate({ action: 'complete', id: record.id })}
            >
              <Button size="small" type="primary">
                确认收货
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="我的订单"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          下单
        </Button>
      }
    >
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

      <Table<Order>
        rowKey="id"
        loading={ordersQuery.isPending}
        columns={columns}
        dataSource={ordersQuery.data?.items ?? []}
        scroll={{ x: 1100 }}
        pagination={{
          current: page,
          pageSize,
          total: ordersQuery.data?.total ?? 0,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
          onChange: (nextPage, nextPageSize) => {
            setPage(nextPage);
            setPageSize(nextPageSize);
          },
        }}
      />

      <Modal
        title="下单"
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={createMutation.isPending}
      >
        <Form<OrderFormValues> form={form} layout="vertical">
          <Form.Item
            name="productId"
            label="商品"
            rules={[{ required: true, message: '请选择商品' }]}
          >
            <Select
              placeholder="请选择商品"
              loading={productsQuery.isPending}
              showSearch
              optionFilterProp="label"
              options={(productsQuery.data?.items ?? []).map((product) => ({
                value: product.id,
                label: `${product.name}（¥${formatMoney(product.price)} / ${product.pv} PV）`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="quantity"
            label="数量"
            rules={[{ required: true, message: '请输入数量' }]}
          >
            <InputNumber style={{ width: '100%' }} min={1} max={999} precision={0} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
