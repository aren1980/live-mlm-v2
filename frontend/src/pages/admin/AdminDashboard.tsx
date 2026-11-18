import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { Alert, Col, Empty, List, Row, Skeleton, Space, Tag } from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  FireOutlined,
  MinusOutlined,
  MoneyCollectOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  TrophyOutlined,
  UserAddOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import { adminApi } from '@/api/admin';
import { formatMoney } from '@/utils/format';
import { COMMISSION_TYPE_LABELS, LEVEL_LABELS } from '@/utils/labels';

/** 深色金融风配色。 */
const C = {
  bg: '#0a0e1a',
  card: '#141a2e',
  border: 'rgba(255,255,255,0.07)',
  text: '#e6ebf5',
  muted: '#8a93a8',
  blue: '#3b82f6',
  cyan: '#22d3ee',
  purple: '#a78bfa',
  gold: '#f59e0b',
  red: '#ff4d4f',
  green: '#52c41a',
};

const PANEL_STYLE: CSSProperties = {
  background: C.card,
  border: `1px solid ${C.border}`,
  borderRadius: 14,
  padding: 20,
  boxShadow: '0 8px 28px rgba(0,0,0,0.35)',
};

const PANEL_TITLE_STYLE: CSSProperties = {
  color: C.text,
  fontSize: 15,
  fontWeight: 600,
  marginBottom: 16,
};

const AXIS_LINE = { lineStyle: { color: 'rgba(255,255,255,0.15)' } };
const SPLIT_LINE = { lineStyle: { color: 'rgba(255,255,255,0.06)' } };

/** 顶部渐变面积（蓝）。 */
const BLUE_AREA = {
  type: 'linear' as const,
  x: 0,
  y: 0,
  x2: 0,
  y2: 1,
  colorStops: [
    { offset: 0, color: 'rgba(59,130,246,0.45)' },
    { offset: 1, color: 'rgba(59,130,246,0.02)' },
  ],
};

/** 顶部渐变面积（紫）。 */
const PURPLE_AREA = {
  type: 'linear' as const,
  x: 0,
  y: 0,
  x2: 0,
  y2: 1,
  colorStops: [
    { offset: 0, color: 'rgba(167,139,250,0.42)' },
    { offset: 1, color: 'rgba(167,139,250,0.02)' },
  ],
};

/** 顶部渐变面积（青）。 */
const CYAN_AREA = {
  type: 'linear' as const,
  x: 0,
  y: 0,
  x2: 0,
  y2: 1,
  colorStops: [
    { offset: 0, color: 'rgba(34,211,238,0.38)' },
    { offset: 1, color: 'rgba(34,211,238,0.02)' },
  ],
};

/** 横向渐变柱体（青→蓝）。 */
const HORIZONTAL_BAR_COLOR = {
  type: 'linear' as const,
  x: 0,
  y: 0,
  x2: 1,
  y2: 0,
  colorStops: [
    { offset: 0, color: C.cyan },
    { offset: 1, color: C.blue },
  ],
};

/** 环比涨跌指示（红涨绿跌，中国习惯）。 */
function ChangeIndicator({ rate }: { rate: number }) {
  const up = rate > 0;
  const flat = rate === 0;
  const color = up ? C.red : flat ? C.muted : C.green;
  const Icon = up ? ArrowUpOutlined : flat ? MinusOutlined : ArrowDownOutlined;
  return (
    <span style={{ color, fontSize: 12, fontWeight: 600 }}>
      <Icon /> {`${Math.abs(rate * 100).toFixed(2)}%`}
      <span style={{ color: C.muted, fontWeight: 400, marginLeft: 6 }}>环比</span>
    </span>
  );
}

/** 排行榜名次徽章。 */
function RankBadge({ rank }: { rank: number }) {
  const color = rank === 1 ? C.gold : rank === 2 ? '#94a3b8' : rank === 3 ? '#c08552' : '#2b3650';
  return (
    <div
      style={{
        width: 24,
        height: 24,
        borderRadius: '50%',
        background: color,
        color: '#0a0e1a',
        fontWeight: 700,
        fontSize: 12,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {rank}
    </div>
  );
}

/** 将 ECharts 触发参数转为可读行（金额带 ¥ 前缀）。 */
function formatTooltip(params: unknown): string {
  const list = params as Array<{ seriesName: string; value: number; axisValue?: string; marker: string }>;
  if (!Array.isArray(list) || list.length === 0) {
    return '';
  }
  const header = list[0]?.axisValue ?? '';
  const rows = list.map((item) => {
    const isMoney = item.seriesName === '销售额' || item.seriesName === '佣金金额';
    const value = isMoney ? `¥${formatMoney(item.value)}` : String(item.value);
    return `${item.marker}${item.seriesName}：${value}`;
  });
  return `${header}<br/>${rows.join('<br/>')}`;
}

/** 管理后台数据看板：金融级深色可视化仪表盘。 */
export default function AdminDashboard() {
  const statsQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'stats'],
    queryFn: adminApi.dashboardStats,
  });
  const analyticsQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'analytics'],
    queryFn: adminApi.dashboardAnalytics,
  });

  const stats = statsQuery.data;
  const analytics = analyticsQuery.data;
  const loading = statsQuery.isPending || analyticsQuery.isPending;
  const error = statsQuery.error ?? analyticsQuery.error;

  const today = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });

  const metrics = [
    {
      title: '总会员',
      icon: <TeamOutlined />,
      accent: C.blue,
      gradient: 'linear-gradient(135deg, #1c2b52 0%, #111a33 100%)',
      value: (stats?.totalMembers ?? 0).toLocaleString('zh-CN'),
      rate: analytics?.growth.members.rate ?? 0,
    },
    {
      title: '总订单',
      icon: <ShoppingCartOutlined />,
      accent: C.cyan,
      gradient: 'linear-gradient(135deg, #103347 0%, #0d1f30 100%)',
      value: (stats?.totalOrders ?? 0).toLocaleString('zh-CN'),
      rate: analytics?.growth.orders.rate ?? 0,
    },
    {
      title: '总销售额',
      icon: <DollarOutlined />,
      accent: C.gold,
      gradient: 'linear-gradient(135deg, #3a2d10 0%, #221a09 100%)',
      value: `¥${formatMoney(stats?.totalSales)}`,
      rate: analytics?.growth.sales.rate ?? 0,
    },
    {
      title: '总佣金',
      icon: <MoneyCollectOutlined />,
      accent: C.purple,
      gradient: 'linear-gradient(135deg, #2c2146 0%, #1a1430 100%)',
      value: `¥${formatMoney(stats?.totalCommissionPaid)}`,
      rate: analytics?.growth.commission.rate ?? 0,
    },
    {
      title: '待发放',
      icon: <ClockCircleOutlined />,
      accent: '#f472b6',
      gradient: 'linear-gradient(135deg, #431e33 0%, #2a1220 100%)',
      value: `¥${formatMoney(stats?.pendingCommission)}`,
      rate: analytics?.growth.pendingCommission.rate ?? 0,
    },
    {
      title: '今日新增',
      icon: <UserAddOutlined />,
      accent: C.green,
      gradient: 'linear-gradient(135deg, #123527 0%, #0b2018 100%)',
      value: (stats?.todayNewMembers ?? 0).toLocaleString('zh-CN'),
      rate: analytics?.growth.todayNewMembers.rate ?? 0,
    },
  ];

  const trendOption = useMemo<EChartsOption>(() => {
    const trend = stats?.trend ?? [];
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#111827',
        borderColor: C.border,
        textStyle: { color: C.text },
        formatter: formatTooltip,
      },
      legend: {
        data: ['销售额', '佣金金额', '订单数'],
        textStyle: { color: C.muted },
        top: 0,
        right: 0,
      },
      grid: { left: 16, right: 16, top: 40, bottom: 8, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: trend.map((p) => p.date.slice(5)),
        axisLine: AXIS_LINE,
        axisLabel: { color: C.muted },
      },
      yAxis: [
        {
          type: 'value',
          name: '金额',
          nameTextStyle: { color: C.muted },
          splitLine: SPLIT_LINE,
          axisLabel: { color: C.muted, formatter: (v: number) => `¥${(v / 10000).toFixed(1)}万` },
        },
        {
          type: 'value',
          name: '订单数',
          nameTextStyle: { color: C.muted },
          splitLine: { show: false },
          axisLabel: { color: C.muted },
          minInterval: 1,
        },
      ],
      series: [
        {
          name: '销售额',
          type: 'line',
          smooth: true,
          symbol: 'none',
          data: trend.map((p) => Number(p.orderAmount)),
          lineStyle: { width: 2, color: C.blue },
          itemStyle: { color: C.blue },
          areaStyle: { color: BLUE_AREA },
        },
        {
          name: '佣金金额',
          type: 'line',
          smooth: true,
          symbol: 'none',
          data: trend.map((p) => Number(p.commissionAmount)),
          lineStyle: { width: 2, color: C.purple },
          itemStyle: { color: C.purple },
          areaStyle: { color: PURPLE_AREA },
        },
        {
          name: '订单数',
          type: 'line',
          smooth: true,
          symbol: 'none',
          yAxisIndex: 1,
          data: trend.map((p) => p.orderCount),
          lineStyle: { width: 2, color: C.cyan, type: 'dashed' },
          itemStyle: { color: C.cyan },
        },
      ],
    };
  }, [stats]);

  const donutOption = useMemo<EChartsOption>(() => {
    const data = (analytics?.commissionTypeBreakdown ?? []).map((item) => ({
      name: COMMISSION_TYPE_LABELS[item.type] ?? item.type,
      value: Number(item.amount),
    }));
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: '#111827',
        borderColor: C.border,
        textStyle: { color: C.text },
        formatter: (p: unknown) => {
          const item = p as { name: string; value: number; percent: number };
          return `${item.name}<br/>¥${formatMoney(item.value)}（${item.percent}%）`;
        },
      },
      legend: {
        bottom: 0,
        icon: 'circle',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: C.muted },
      },
      color: [C.gold, C.blue, C.cyan, C.purple, '#f472b6', '#34d399'],
      series: [
        {
          name: '佣金类型',
          type: 'pie',
          radius: ['52%', '74%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: C.card, borderWidth: 2 },
          label: { show: false },
          emphasis: {
            label: { show: true, color: C.text, fontSize: 14, fontWeight: 600, formatter: '{b}\n{d}%' },
          },
          data,
        },
      ],
    };
  }, [analytics]);

  const levelOption = useMemo<EChartsOption>(() => {
    const rows = (analytics?.levelDistribution ?? []).map((item) => ({
      name: LEVEL_LABELS[item.level] ?? item.level,
      value: item.count,
    }));
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#111827',
        borderColor: C.border,
        textStyle: { color: C.text },
      },
      grid: { left: 16, right: 24, top: 16, bottom: 8, containLabel: true },
      xAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: SPLIT_LINE,
        axisLabel: { color: C.muted },
      },
      yAxis: {
        type: 'category',
        data: rows.map((r) => r.name),
        axisLine: AXIS_LINE,
        axisLabel: { color: C.text },
      },
      series: [
        {
          name: '会员数',
          type: 'bar',
          barWidth: 16,
          data: rows.map((r) => r.value),
          itemStyle: { borderRadius: [0, 4, 4, 0], color: HORIZONTAL_BAR_COLOR },
        },
      ],
    };
  }, [analytics]);

  const memberOption = useMemo<EChartsOption>(() => {
    const trend = analytics?.memberTrend ?? [];
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#111827',
        borderColor: C.border,
        textStyle: { color: C.text },
      },
      grid: { left: 16, right: 16, top: 24, bottom: 8, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: trend.map((p) => p.date.slice(5)),
        axisLine: AXIS_LINE,
        axisLabel: { color: C.muted },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: SPLIT_LINE,
        axisLabel: { color: C.muted },
      },
      series: [
        {
          name: '新增会员',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 4,
          data: trend.map((p) => p.count),
          lineStyle: { width: 2, color: C.cyan },
          itemStyle: { color: C.cyan },
          areaStyle: { color: CYAN_AREA },
        },
      ],
    };
  }, [analytics]);

  return (
    <div
      style={{
        margin: -24,
        minHeight: 'calc(100vh - 48px)',
        background: C.bg,
        padding: 24,
        color: C.text,
      }}
    >
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: C.text }}>经营数据看板</div>
        <div style={{ color: C.muted, fontSize: 13, marginTop: 4 }}>{today}</div>
      </div>

      {error ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="看板数据加载失败"
          description={(error as Error)?.message ?? '请稍后重试'}
        />
      ) : null}

      {loading ? (
        <Skeleton active paragraph={{ rows: 12 }} />
      ) : (
        <>
          <Row gutter={[16, 16]}>
            {metrics.map((m) => (
              <Col xs={24} sm={12} lg={8} xl={4} key={m.title}>
                <div
                  style={{
                    position: 'relative',
                    overflow: 'hidden',
                    background: m.gradient,
                    border: `1px solid ${C.border}`,
                    borderRadius: 14,
                    padding: '18px 18px 16px',
                    minHeight: 132,
                  }}
                >
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: m.accent }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ color: C.muted, fontSize: 13 }}>{m.title}</div>
                      <div
                        style={{
                          color: C.text,
                          fontSize: 26,
                          fontWeight: 700,
                          marginTop: 10,
                          letterSpacing: 0.5,
                          fontFamily: "'DIN Alternate', 'Segoe UI', sans-serif",
                        }}
                      >
                        {m.value}
                      </div>
                    </div>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: `${m.accent}1f`,
                        color: m.accent,
                        fontSize: 20,
                      }}
                    >
                      {m.icon}
                    </div>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <ChangeIndicator rate={m.rate} />
                  </div>
                </div>
              </Col>
            ))}
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
            <Col xs={24} lg={16}>
              <div style={PANEL_STYLE}>
                <div style={PANEL_TITLE_STYLE}>近 30 天订单 / 佣金趋势</div>
                <ReactECharts option={trendOption} style={{ height: 340 }} notMerge lazyUpdate />
              </div>
            </Col>
            <Col xs={24} lg={8}>
              <div style={PANEL_STYLE}>
                <div style={PANEL_TITLE_STYLE}>佣金类型占比</div>
                <ReactECharts option={donutOption} style={{ height: 340 }} notMerge lazyUpdate />
              </div>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
            <Col xs={24} lg={12}>
              <div style={PANEL_STYLE}>
                <div style={PANEL_TITLE_STYLE}>职级分布</div>
                <ReactECharts option={levelOption} style={{ height: 300 }} notMerge lazyUpdate />
              </div>
            </Col>
            <Col xs={24} lg={12}>
              <div style={PANEL_STYLE}>
                <div style={PANEL_TITLE_STYLE}>会员增长趋势</div>
                <ReactECharts option={memberOption} style={{ height: 300 }} notMerge lazyUpdate />
              </div>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
            <Col xs={24} lg={12}>
              <div style={PANEL_STYLE}>
                <div style={{ ...PANEL_TITLE_STYLE, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <TrophyOutlined style={{ color: C.gold }} /> 本月销售 TOP 会员
                </div>
                <List
                  dataSource={analytics?.topSellers ?? []}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" /> }}
                  renderItem={(item, index) => (
                    <List.Item style={{ borderBlockEnd: `1px solid ${C.border}`, padding: '10px 0' }}>
                      <List.Item.Meta
                        avatar={<RankBadge rank={index + 1} />}
                        title={
                          <Space>
                            <span style={{ color: C.text, fontWeight: 600 }}>{item.username}</span>
                            <Tag style={{ background: 'transparent', color: C.muted, borderColor: C.border }}>
                              {LEVEL_LABELS[item.level] ?? item.level}
                            </Tag>
                          </Space>
                        }
                      />
                      <span style={{ color: C.gold, fontWeight: 700 }}>¥{formatMoney(item.salesAmount)}</span>
                    </List.Item>
                  )}
                />
              </div>
            </Col>
            <Col xs={24} lg={12}>
              <div style={PANEL_STYLE}>
                <div style={{ ...PANEL_TITLE_STYLE, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FireOutlined style={{ color: C.red }} /> 热销商品 TOP
                </div>
                <List
                  dataSource={analytics?.topProducts ?? []}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" /> }}
                  renderItem={(item, index) => (
                    <List.Item style={{ borderBlockEnd: `1px solid ${C.border}`, padding: '10px 0' }}>
                      <List.Item.Meta
                        avatar={<RankBadge rank={index + 1} />}
                        title={<span style={{ color: C.text, fontWeight: 600 }}>{item.name}</span>}
                        description={<span style={{ color: C.muted }}>销量 {item.quantity} 件</span>}
                      />
                      <span style={{ color: C.cyan, fontWeight: 700 }}>¥{formatMoney(item.salesAmount)}</span>
                    </List.Item>
                  )}
                />
              </div>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
}
