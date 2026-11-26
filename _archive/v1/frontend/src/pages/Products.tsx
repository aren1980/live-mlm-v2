import { useMemo, useState, type Key } from 'react';
import {
  App,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  Upload,
} from 'antd';
import type { TableProps, UploadFile, UploadProps } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productApi, type CreateProductPayload } from '@/api/product';
import { uploadImage } from '@/api/upload';
import { useAuthStore } from '@/store/auth.store';
import type { Product, ProductSalesStat } from '@/types/entities';
import { ProductCategory, ProductStatus, UserRole } from '@/types/enums';
import { formatDateTime, formatMoney, formatPv } from '@/utils/format';
import { PRODUCT_CATEGORY_LABELS, PRODUCT_STATUS_LABELS } from '@/utils/labels';

interface ProductFormValues {
  name: string;
  category: ProductCategory;
  price: string;
  costPrice: string;
  pv: number;
  status: ProductStatus;
  coverImage?: string;
  images?: string[];
  description?: string;
  sort?: number;
  isCommissionEnabled?: boolean;
  purchaseLimit?: number;
}

const CATEGORY_OPTIONS = Object.values(ProductCategory).map((value) => ({
  value,
  label: PRODUCT_CATEGORY_LABELS[value],
}));

const STATUS_OPTIONS = Object.values(ProductStatus).map((value) => ({
  value,
  label: PRODUCT_STATUS_LABELS[value],
}));

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ACCEPT_IMAGE = 'image/jpeg,image/png,image/webp';

/** 从上传文件项中解析服务端返回的图片 URL。 */
function extractUrl(file: UploadFile): string | undefined {
  const response = file.response as { url?: string } | undefined;
  return response?.url ?? file.url ?? file.thumbUrl;
}

/** 将服务端图片 URL 转成 Upload 预览所需的 file 项。 */
function urlToFile(url: string, uid: string): UploadFile {
  return { uid, name: url.split('/').pop() ?? 'image', status: 'done', url, thumbUrl: url };
}

/** 商品列表/管理：会员只读，admin 可增删改（含封面图/多图/描述/排序/限购/佣金开关）。 */
export default function Products() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === UserRole.ADMIN;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [category, setCategory] = useState<ProductCategory | undefined>();
  const [status, setStatus] = useState<ProductStatus | undefined>();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form] = Form.useForm<ProductFormValues>();
  const [coverFileList, setCoverFileList] = useState<UploadFile[]>([]);
  const [imagesFileList, setImagesFileList] = useState<UploadFile[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);

  const productsQuery = useQuery({
    queryKey: ['products', { page, pageSize, category, status }],
    queryFn: () => productApi.list({ page, pageSize, category, status }),
  });

  const statsQuery = useQuery({
    queryKey: ['admin', 'products', 'stats'],
    queryFn: productApi.stats,
    enabled: isAdmin,
  });

  const batchStatusMutation = useMutation({
    mutationFn: ({ ids, nextStatus }: { ids: number[]; nextStatus: ProductStatus }) =>
      productApi.batchStatus({ ids, status: nextStatus }),
    onSuccess: () => {
      message.success('批量操作成功');
      setSelectedRowKeys([]);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'products', 'stats'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const statsMap = useMemo(() => {
    const map = new Map<number, ProductSalesStat>();
    for (const item of statsQuery.data?.items ?? []) {
      map.set(item.productId, item);
    }
    return map;
  }, [statsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      const payload: CreateProductPayload = { ...values };
      if (editing) {
        return productApi.update(editing.id, payload);
      }
      return productApi.create(payload);
    },
    onSuccess: () => {
      message.success(editing ? '商品已更新' : '商品已创建');
      setModalOpen(false);
      setEditing(null);
      form.resetFields();
      setCoverFileList([]);
      setImagesFileList([]);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const removeMutation = useMutation({
    mutationFn: (id: number) => productApi.remove(id),
    onSuccess: () => {
      message.success('商品已删除');
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const openCreate = (): void => {
    setEditing(null);
    form.resetFields();
    setCoverFileList([]);
    setImagesFileList([]);
    form.setFieldsValue({
      category: ProductCategory.PRODUCT,
      price: '0.00',
      costPrice: '0.00',
      pv: 0,
      status: ProductStatus.ON_SALE,
      images: [],
      sort: 0,
      isCommissionEnabled: true,
      purchaseLimit: 0,
    });
    setModalOpen(true);
  };

  const openEdit = (record: Product): void => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      category: record.category,
      price: record.price,
      costPrice: record.costPrice,
      pv: record.pv,
      status: record.status,
      coverImage: record.coverImage ?? undefined,
      images: record.images ?? [],
      description: record.description ?? undefined,
      sort: record.sort ?? 0,
      isCommissionEnabled: record.isCommissionEnabled ?? true,
      purchaseLimit: record.purchaseLimit ?? 0,
    });
    setCoverFileList(record.coverImage ? [urlToFile(record.coverImage, 'cover')] : []);
    setImagesFileList((record.images ?? []).map((url, index) => urlToFile(url, `img-${index}`)));
    setModalOpen(true);
  };

  const handleSubmit = (): void => {
    form.validateFields().then((values) => saveMutation.mutate(values));
  };

  const beforeUpload = (file: File): boolean | typeof Upload.LIST_IGNORE => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      message.error('仅支持 jpg/png/webp 格式图片');
      return Upload.LIST_IGNORE;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      message.error('图片不能超过 5MB');
      return Upload.LIST_IGNORE;
    }
    return true;
  };

  const handleUploadRequest: UploadProps['customRequest'] = async (options) => {
    const { file, onSuccess, onError } = options;
    try {
      const { url } = await uploadImage(file as File);
      onSuccess?.({ url });
    } catch (err) {
      message.error((err as Error).message);
      onError?.(err as Error);
    }
  };

  const handleCoverChange: UploadProps['onChange'] = ({ fileList }) => {
    const next = fileList.slice(-1).map((file) => {
      const url = extractUrl(file);
      return { ...file, url, thumbUrl: url };
    });
    setCoverFileList(next);
    form.setFieldValue('coverImage', next[0]?.url);
  };

  const handleImagesChange: UploadProps['onChange'] = ({ fileList }) => {
    const mapped = fileList.map((file) => {
      const url = extractUrl(file);
      return { ...file, url, thumbUrl: url };
    });
    setImagesFileList(mapped);
    form.setFieldValue(
      'images',
      mapped.map((file) => file.url).filter((url): url is string => Boolean(url)),
    );
  };

  const handlePreview = (file: UploadFile): void => {
    const url = extractUrl(file);
    if (url) {
      window.open(url, '_blank');
    }
  };

  const columns: TableProps<Product>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    {
      title: '封面图',
      dataIndex: 'coverImage',
      width: 84,
      render: (value: string | null) =>
        value ? (
          <img
            src={value}
            alt="封面"
            style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6 }}
          />
        ) : (
          <span style={{ color: '#999' }}>-</span>
        ),
    },
    { title: '名称', dataIndex: 'name', ellipsis: true },
    {
      title: '品类',
      dataIndex: 'category',
      width: 90,
      render: (value: ProductCategory) => PRODUCT_CATEGORY_LABELS[value] ?? value,
    },
    {
      title: '零售价',
      dataIndex: 'price',
      width: 110,
      align: 'right',
      render: (value: string) => `¥${formatMoney(value)}`,
    },
    {
      title: '成本价',
      dataIndex: 'costPrice',
      width: 110,
      align: 'right',
      render: (value: string) => `¥${formatMoney(value)}`,
    },
    { title: 'PV', dataIndex: 'pv', width: 80, align: 'right', render: (v: number) => formatPv(v) },
    ...(isAdmin
      ? [
          {
            title: '销量',
            key: 'salesCount',
            width: 90,
            align: 'right' as const,
            render: (_: unknown, record: Product) => statsMap.get(record.id)?.salesCount ?? 0,
          },
          {
            title: '销售额',
            key: 'salesAmount',
            width: 130,
            align: 'right' as const,
            render: (_: unknown, record: Product) => `¥${formatMoney(statsMap.get(record.id)?.salesAmount)}`,
          },
        ]
      : []),
    {
      title: '佣金',
      dataIndex: 'isCommissionEnabled',
      width: 80,
      render: (value: boolean) =>
        value ? <Tag color="green">参与</Tag> : <Tag>不参与</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: ProductStatus) => (
        <Tag color={value === ProductStatus.ON_SALE ? 'green' : 'default'}>
          {PRODUCT_STATUS_LABELS[value] ?? value}
        </Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
    ...(isAdmin
      ? [
          {
            title: '操作',
            key: 'actions',
            width: 140,
            render: (_: unknown, record: Product) => (
              <Space>
                <Button size="small" onClick={() => openEdit(record)}>
                  编辑
                </Button>
                <Popconfirm
                  title="确定删除该商品？"
                  onConfirm={() => removeMutation.mutate(record.id)}
                >
                  <Button size="small" danger>
                    删除
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  return (
    <Card
      title="商品列表"
      extra={
        isAdmin ? (
          <Space wrap>
            <Button
              disabled={selectedRowKeys.length === 0}
              onClick={() =>
                batchStatusMutation.mutate({
                  ids: selectedRowKeys.map(Number),
                  nextStatus: ProductStatus.ON_SALE,
                })
              }
            >
              批量上架
            </Button>
            <Button
              danger
              disabled={selectedRowKeys.length === 0}
              onClick={() =>
                batchStatusMutation.mutate({
                  ids: selectedRowKeys.map(Number),
                  nextStatus: ProductStatus.OFF_SALE,
                })
              }
            >
              批量下架
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新增商品
            </Button>
          </Space>
        ) : null
      }
    >
      {isAdmin ? (
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col xs={12} sm={6}>
            <Statistic title="商品总数" value={statsQuery.data?.summary.productCount ?? 0} />
          </Col>
          <Col xs={12} sm={6}>
            <Statistic title="总销量" value={statsQuery.data?.summary.totalSalesCount ?? 0} />
          </Col>
          <Col xs={12} sm={6}>
            <Statistic
              title="总销售额"
              value={Number(statsQuery.data?.summary.totalSalesAmount ?? 0)}
              precision={2}
              prefix="¥"
            />
          </Col>
          <Col xs={12} sm={6}>
            <Statistic title="总PV" value={statsQuery.data?.summary.totalPv ?? 0} />
          </Col>
        </Row>
      ) : null}

      <Space style={{ marginBottom: 16 }} wrap>
        <Select
          placeholder="品类"
          allowClear
          style={{ width: 140 }}
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
        />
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

      <Table<Product>
        rowKey="id"
        loading={productsQuery.isPending}
        columns={columns}
        dataSource={productsQuery.data?.items ?? []}
        rowSelection={
          isAdmin
            ? {
                selectedRowKeys,
                onChange: (keys) => setSelectedRowKeys(keys),
              }
            : undefined
        }
        scroll={{ x: 1100 }}
        pagination={{
          current: page,
          pageSize,
          total: productsQuery.data?.total ?? 0,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
          onChange: (nextPage, nextPageSize) => {
            setPage(nextPage);
            setPageSize(nextPageSize);
          },
        }}
      />

      <Modal
        title={editing ? '编辑商品' : '新增商品'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={saveMutation.isPending}
        width={760}
        destroyOnClose
      >
        <Form<ProductFormValues>
          form={form}
          layout="vertical"
          initialValues={{ status: ProductStatus.ON_SALE, isCommissionEnabled: true }}
        >
          <Divider orientation="left" plain>
            基础信息
          </Divider>
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入商品名称' }]}>
            <Input placeholder="商品名称" maxLength={128} />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="category" label="品类" rules={[{ required: true }]}>
                <Select options={CATEGORY_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="status" label="状态" rules={[{ required: true }]}>
                <Select options={STATUS_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="price" label="零售价" rules={[{ required: true, message: '请输入零售价' }]}>
                <InputNumber style={{ width: '100%' }} min={0} precision={2} stringMode placeholder="0.00" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="costPrice" label="成本价" rules={[{ required: true, message: '请输入成本价' }]}>
                <InputNumber style={{ width: '100%' }} min={0} precision={2} stringMode placeholder="0.00" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="pv" label="PV" rules={[{ required: true, message: '请输入 PV' }]}>
                <InputNumber style={{ width: '100%' }} min={0} precision={0} placeholder="0" />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" plain>
            展示信息
          </Divider>
          <Form.Item name="coverImage" label="封面图">
            <Upload
              listType="picture-card"
              accept={ACCEPT_IMAGE}
              maxCount={1}
              fileList={coverFileList}
              beforeUpload={beforeUpload}
              customRequest={handleUploadRequest}
              onChange={handleCoverChange}
              onPreview={handlePreview}
            >
              {coverFileList.length >= 1 ? null : (
                <div>
                  <PlusOutlined />
                  <div style={{ marginTop: 8 }}>封面</div>
                </div>
              )}
            </Upload>
          </Form.Item>
          <Form.Item name="images" label="商品多图">
            <Upload
              listType="picture-card"
              accept={ACCEPT_IMAGE}
              maxCount={8}
              fileList={imagesFileList}
              beforeUpload={beforeUpload}
              customRequest={handleUploadRequest}
              onChange={handleImagesChange}
              onPreview={handlePreview}
            >
              {imagesFileList.length >= 8 ? null : (
                <div>
                  <PlusOutlined />
                  <div style={{ marginTop: 8 }}>上传</div>
                </div>
              )}
            </Upload>
          </Form.Item>
          <Form.Item name="description" label="商品描述">
            <Input.TextArea rows={4} placeholder="支持纯文本/富文本描述" maxLength={5000} showCount />
          </Form.Item>

          <Divider orientation="left" plain>
            运营配置
          </Divider>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="sort" label="排序权重（越大越靠前）">
                <InputNumber style={{ width: '100%' }} min={0} precision={0} placeholder="0" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="purchaseLimit" label="限购数量（0 = 不限购）">
                <InputNumber style={{ width: '100%' }} min={0} precision={0} placeholder="0" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="isCommissionEnabled"
            label="是否参与佣金结算"
            valuePropName="checked"
            extra="关闭后该商品产生的订单不参与佣金结算"
          >
            <Switch checkedChildren="参与" unCheckedChildren="不参与" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
