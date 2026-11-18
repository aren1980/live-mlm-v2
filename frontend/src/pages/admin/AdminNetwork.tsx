import { useMemo, useState } from 'react';
import {
  Card,
  Col,
  Descriptions,
  Empty,
  Input,
  List,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tree,
} from 'antd';
import type { TableProps, TreeDataNode } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { networkApi } from '@/api/network';
import type { NetworkMemberItem, NetworkSearchItem, NetworkTreeNode } from '@/types/entities';
import { Level } from '@/types/enums';
import { formatPv } from '@/utils/format';
import { LEVEL_LABELS, USER_STATUS_LABELS } from '@/utils/labels';

/** 将后端 NetworkTreeNode 递归转换为 AntD Tree 数据，并记录节点映射。 */
function toTreeData(node: NetworkTreeNode, map: Map<number, NetworkTreeNode>): TreeDataNode {
  map.set(node.id, node);
  return {
    key: node.id,
    title: (
      <Space size="small">
        <span>{node.username}</span>
        <Tag color="geekblue">{LEVEL_LABELS[node.level] ?? node.level}</Tag>
        <Tag>直推 {node.directCount}</Tag>
        <Tag>团队 {node.teamSize}</Tag>
      </Space>
    ),
    children: node.children.map((child) => toTreeData(child, map)),
  };
}

const LEVEL_OPTIONS = Object.values(Level).map((value) => ({ value, label: LEVEL_LABELS[value] }));

/** 网络管理：左侧搜索/选根节点，中间团队树，右侧节点详情 + 下级列表。 */
export default function AdminNetwork() {
  const [rootId, setRootId] = useState<number | undefined>();
  const [maxDepth, setMaxDepth] = useState(3);
  const [selected, setSelected] = useState<NetworkTreeNode | null>(null);
  const [keyword, setKeyword] = useState('');
  const [memberPage, setMemberPage] = useState(1);
  const [memberPageSize, setMemberPageSize] = useState(10);
  const [memberLevel, setMemberLevel] = useState<Level | undefined>();

  const statsQuery = useQuery({
    queryKey: ['admin', 'network', 'stats'],
    queryFn: networkApi.stats,
  });

  const treeQuery = useQuery({
    queryKey: ['admin', 'network', 'tree', { rootId, maxDepth }],
    queryFn: () => networkApi.tree(rootId, maxDepth),
  });

  const searchQuery = useQuery({
    queryKey: ['admin', 'network', 'search', keyword],
    queryFn: () => networkApi.search(keyword),
    enabled: keyword.trim().length > 0,
  });

  const membersQuery = useQuery({
    queryKey: ['admin', 'network', 'members', { userId: selected?.id, memberPage, memberPageSize, memberLevel }],
    queryFn: () =>
      networkApi.members({
        userId: selected?.id as number,
        page: memberPage,
        pageSize: memberPageSize,
        level: memberLevel,
      }),
    enabled: selected !== null,
  });

  const { treeData, nodeMap } = useMemo(() => {
    const map = new Map<number, NetworkTreeNode>();
    const data = (treeQuery.data ?? []).map((node) => toTreeData(node, map));
    return { treeData: data, nodeMap: map };
  }, [treeQuery.data]);

  const memberColumns: TableProps<NetworkMemberItem>['columns'] = [
    { title: 'ID', dataIndex: 'userId', width: 70 },
    { title: '用户名', dataIndex: 'username', width: 120 },
    { title: '手机号', dataIndex: 'phone', width: 130, render: (v: string | null) => v ?? '-' },
    {
      title: '职级',
      dataIndex: 'level',
      width: 110,
      render: (value: Level) => <Tag color="geekblue">{LEVEL_LABELS[value] ?? value}</Tag>,
    },
    { title: 'PV', dataIndex: 'pvTotal', width: 80, align: 'right', render: (v: number) => formatPv(v) },
    { title: '层级', dataIndex: 'depth', width: 70, align: 'right' },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (v: NetworkMemberItem['status']) => USER_STATUS_LABELS[v] ?? v,
    },
  ];

  const handleSelectRoot = (id: number): void => {
    setRootId(id);
    setSelected(null);
  };

  return (
    <Row gutter={16}>
      <Col xs={24} lg={6}>
        <Card title="网络统计" size="small" style={{ marginBottom: 16 }}>
          <Row gutter={8}>
            <Col span={12}>
              <Statistic title="总会员" value={statsQuery.data?.totalMembers ?? 0} />
            </Col>
            <Col span={12}>
              <Statistic title="活跃会员" value={statsQuery.data?.activeMembers ?? 0} />
            </Col>
            <Col span={12}>
              <Statistic title="最大深度" value={statsQuery.data?.maxDepth ?? 0} />
            </Col>
          </Row>
        </Card>

        <Card title="搜索会员 / 选根节点" size="small">
          <Input.Search
            placeholder="用户名 / 手机号"
            allowClear
            onSearch={(value) => setKeyword(value.trim())}
            style={{ marginBottom: 12 }}
          />
          <List<NetworkSearchItem>
            size="small"
            loading={searchQuery.isFetching}
            dataSource={searchQuery.data ?? []}
            locale={{ emptyText: <Empty description="输入关键词搜索" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
            renderItem={(item) => (
              <List.Item
                style={{ cursor: 'pointer' }}
                onClick={() => handleSelectRoot(item.id)}
              >
                <Space>
                  <span>{item.username}</span>
                  <Tag color="geekblue">{LEVEL_LABELS[item.level] ?? item.level}</Tag>
                </Space>
              </List.Item>
            )}
          />
          <Space direction="vertical" style={{ width: '100%', marginTop: 12 }}>
            <span>展示层级：</span>
            <Select
              value={maxDepth}
              style={{ width: '100%' }}
              onChange={(value) => setMaxDepth(value)}
              options={[1, 2, 3, 4, 5].map((depth) => ({ value: depth, label: `${depth} 级` }))}
            />
          </Space>
        </Card>
      </Col>

      <Col xs={24} lg={10}>
        <Card title="团队网络树" size="small">
          {treeQuery.isPending ? (
            <div style={{ textAlign: 'center', padding: 32 }}>加载中…</div>
          ) : treeData.length > 0 ? (
            <Tree
              blockNode
              showLine
              defaultExpandAll
              treeData={treeData}
              onSelect={(keys) => {
                const key = Number(keys[0]);
                setSelected(nodeMap.get(key) ?? null);
              }}
            />
          ) : (
            <Empty description="暂无团队树数据" />
          )}
        </Card>
      </Col>

      <Col xs={24} lg={8}>
        <Card title="节点详情" size="small" style={{ marginBottom: 16 }}>
          {selected ? (
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label="ID">{selected.id}</Descriptions.Item>
              <Descriptions.Item label="用户名">{selected.username}</Descriptions.Item>
              <Descriptions.Item label="职级">{LEVEL_LABELS[selected.level] ?? selected.level}</Descriptions.Item>
              <Descriptions.Item label="PV">{formatPv(selected.pvTotal)}</Descriptions.Item>
              <Descriptions.Item label="直推">{selected.directCount} 人</Descriptions.Item>
              <Descriptions.Item label="团队">{selected.teamSize} 人</Descriptions.Item>
            </Descriptions>
          ) : (
            <Empty description="点击左侧树节点查看详情" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          )}
        </Card>

        <Card title="下级列表" size="small">
          <Space style={{ marginBottom: 12 }}>
            <Select
              placeholder="职级"
              allowClear
              style={{ width: 150 }}
              options={LEVEL_OPTIONS}
              value={memberLevel}
              onChange={(value) => {
                setMemberLevel(value);
                setMemberPage(1);
              }}
            />
          </Space>
          <Table<NetworkMemberItem>
            rowKey="userId"
            size="small"
            loading={membersQuery.isFetching}
            columns={memberColumns}
            dataSource={membersQuery.data?.items ?? []}
            scroll={{ x: 640 }}
            pagination={{
              current: memberPage,
              pageSize: memberPageSize,
              total: membersQuery.data?.total ?? 0,
              showSizeChanger: true,
              onChange: (nextPage, nextPageSize) => {
                setMemberPage(nextPage);
                setMemberPageSize(nextPageSize);
              },
            }}
          />
        </Card>
      </Col>
    </Row>
  );
}
