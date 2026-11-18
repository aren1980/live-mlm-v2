import { useMemo, useState } from 'react';
import { Card, Empty, Select, Skeleton, Space, Tag, Tree } from 'antd';
import type { TreeDataNode } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { referralApi } from '@/api/referral';
import type { TeamNode } from '@/types/entities';
import { LEVEL_LABELS } from '@/utils/labels';

/** 将后端 TeamNode 递归转换为 AntD Tree 数据。 */
function toTreeData(node: TeamNode): TreeDataNode {
  return {
    key: node.userId,
    title: (
      <Space size="small">
        <span>{node.username}</span>
        <Tag color="geekblue">{LEVEL_LABELS[node.level] ?? node.level}</Tag>
        <Tag>{node.referralCode}</Tag>
      </Space>
    ),
    children: node.children.map(toTreeData),
  };
}

/** 我的团队：团队树可视化，展示层级关系（佣金结算仅追溯两级）。 */
export default function Team() {
  const [maxDepth, setMaxDepth] = useState(2);

  const query = useQuery({
    queryKey: ['team-tree', maxDepth],
    queryFn: () => referralApi.teamTree(maxDepth),
  });

  const treeData = useMemo(() => {
    if (!query.data) {
      return [];
    }
    return [toTreeData(query.data)];
  }, [query.data]);

  return (
    <Card
      title="我的团队"
      extra={
        <Space>
          <span>展示层级：</span>
          <Select
            value={maxDepth}
            style={{ width: 90 }}
            onChange={(value) => setMaxDepth(value)}
            options={[1, 2, 3, 4, 5].map((depth) => ({ value: depth, label: `${depth} 级` }))}
          />
        </Space>
      }
    >
      {query.isPending ? (
        <Skeleton active />
      ) : query.isError ? (
        <Empty description="团队数据加载失败，请稍后重试" />
      ) : query.data ? (
        <Tree defaultExpandAll treeData={treeData} showLine blockNode />
      ) : (
        <Empty description="暂无团队数据" />
      )}
    </Card>
  );
}
