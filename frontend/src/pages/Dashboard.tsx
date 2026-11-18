import { Card, Col, Empty, Row, Skeleton, Space, Statistic, Tag, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import { authApi } from '@/api/auth';
import { walletApi } from '@/api/wallet';
import { useAuthStore } from '@/store/auth.store';
import { formatMoney, formatPv } from '@/utils/format';
import { LEVEL_LABELS, USER_ROLE_LABELS, USER_STATUS_LABELS } from '@/utils/labels';
import { UserStatus } from '@/types/enums';

const { Title, Text } = Typography;

/** 仪表盘：个人概览（职级/邀请码）+ 钱包数据卡片 + 钱包构成图表。 */
export default function Dashboard() {
  const user = useAuthStore((s) => s.user);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: authApi.me,
    enabled: Boolean(useAuthStore.getState().token),
    staleTime: 5 * 60 * 1000,
  });

  const walletQuery = useQuery({
    queryKey: ['wallet', 'me'],
    queryFn: walletApi.me,
    retry: false,
  });

  const profile = meQuery.data ?? user;
  const wallet = walletQuery.data;

  const chartOption: EChartsOption = {
    tooltip: { trigger: 'axis' },
    grid: { left: 40, right: 20, top: 30, bottom: 30 },
    xAxis: { type: 'category', data: ['可提现余额', '冻结金额', '累计佣金', '累计提现'] },
    yAxis: { type: 'value' },
    series: [
      {
        type: 'bar',
        barWidth: 40,
        data: wallet
          ? [
              Number(wallet.balance),
              Number(wallet.frozenBalance),
              Number(wallet.totalEarned),
              Number(wallet.totalWithdrawn),
            ]
          : [0, 0, 0, 0],
        itemStyle: { color: '#1677ff', borderRadius: [4, 4, 0, 0] },
      },
    ],
  };

  const statCards = [
    { title: '职级', value: profile ? LEVEL_LABELS[profile.level] ?? profile.level : '--', prefix: null },
    { title: '累计 PV', value: profile ? formatPv(profile.pvTotal) : '--', prefix: null },
    { title: '可提现余额', value: wallet ? formatMoney(wallet.balance) : '--', prefix: '¥' },
    { title: '冻结金额', value: wallet ? formatMoney(wallet.frozenBalance) : '--', prefix: '¥' },
    { title: '累计佣金', value: wallet ? formatMoney(wallet.totalEarned) : '--', prefix: '¥' },
    { title: '累计提现', value: wallet ? formatMoney(wallet.totalWithdrawn) : '--', prefix: '¥' },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card>
        <Space direction="vertical" size="small" style={{ width: '100%' }}>
          <Title level={4} style={{ margin: 0 }}>
            你好，{profile?.username ?? '--'}
          </Title>
          <Space wrap>
            {profile && (
              <>
                <Tag color="blue">{USER_ROLE_LABELS[profile.role] ?? profile.role}</Tag>
                <Tag color="geekblue">{LEVEL_LABELS[profile.level] ?? profile.level}</Tag>
                <Tag color={profile.status === UserStatus.ACTIVE ? 'green' : 'red'}>
                  {USER_STATUS_LABELS[profile.status] ?? profile.status}
                </Tag>
              </>
            )}
            {profile && (
              <Text type="secondary">
                邀请码：<Text copyable>{profile.referralCode}</Text>
              </Text>
            )}
          </Space>
        </Space>
      </Card>

      <Row gutter={[16, 16]}>
        {statCards.map((card) => (
          <Col xs={12} sm={12} md={8} lg={4} key={card.title}>
            <Card>
              <Statistic
                title={card.title}
                value={card.value}
                prefix={card.prefix ?? undefined}
                valueStyle={{ fontSize: 22 }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Card title="钱包构成">
        {walletQuery.isPending ? (
          <Skeleton active />
        ) : walletQuery.isError ? (
          <Empty description="钱包接口暂未接入，无法展示数据" />
        ) : (
          <ReactECharts option={chartOption} style={{ height: 320 }} notMerge lazyUpdate />
        )}
      </Card>
    </Space>
  );
}
