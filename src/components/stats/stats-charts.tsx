"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };
const tick = { fill: "var(--muted-foreground)", fontSize: 11 };

function ChartFrame({ label, height = 256, children }: { label: string; height?: number; children: React.ReactElement }) {
  return (
    <div style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

/** 月別のレビュー数・完了数（棒グラフ） */
export function MonthlyBarChart({ data }: { data: Array<{ label: string; reviews: number; completed: number }> }) {
  return (
    <ChartFrame label="月別のレビュー数と完了数">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--accent)", opacity: 0.4 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="reviews" name="レビュー" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="completed" name="完了" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartFrame>
  );
}

/** カテゴリ別の割合（円グラフ） */
export function CategoryPieChart({ data, unit = "作品" }: { data: Array<{ name: string; value: number }>; unit?: string }) {
  const filtered = data.filter((d) => d.value > 0);
  return (
    <ChartFrame label="カテゴリ別の割合">
      <PieChart>
        <Pie data={filtered} dataKey="value" nameKey="name" innerRadius="50%" outerRadius="80%" paddingAngle={2} stroke="none">
          {filtered.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} ${unit}`]} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ChartFrame>
  );
}

/** 点数分布（0〜10 の棒グラフ） */
export function ScoreDistributionChart({ data, height = 200 }: { data: Array<{ score: number; count: number }>; height?: number }) {
  return (
    <ChartFrame label="点数分布グラフ" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="score" tick={tick} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
        <Tooltip
          cursor={{ fill: "var(--accent)", opacity: 0.4 }}
          contentStyle={tooltipStyle}
          labelFormatter={(l) => `${l} 点`}
          formatter={(v) => [`${v} 件`, "レビュー"]}
        />
        <Bar dataKey="count" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartFrame>
  );
}

/** 年別の推移（折れ線グラフ） */
export function YearlyLineChart({ data }: { data: Array<{ year: number; reviews: number; completed: number; avg_score: number | null }> }) {
  return (
    <ChartFrame label="年別の推移">
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="year" tick={tick} tickLine={false} axisLine={false} />
        <YAxis yAxisId="count" allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
        <YAxis yAxisId="score" orientation="right" domain={[0, 10]} tick={tick} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line yAxisId="count" type="monotone" dataKey="reviews" name="レビュー" stroke="var(--chart-1)" strokeWidth={2} />
        <Line yAxisId="count" type="monotone" dataKey="completed" name="完了" stroke="var(--chart-3)" strokeWidth={2} />
        <Line yAxisId="score" type="monotone" dataKey="avg_score" name="平均点" stroke="var(--chart-4)" strokeDasharray="4 4" />
      </LineChart>
    </ChartFrame>
  );
}

/** 項目別評価の平均（レーダーチャート）。未評価の項目は 0 ではなく欠損として扱う */
export function AspectRadarChart({ data }: { data: Array<{ name: string; avg_score: number | null; count: number }> }) {
  const chartData = data.map((d) => ({ name: d.name, value: d.avg_score == null ? 0 : Number(d.avg_score), count: d.count }));
  return (
    <ChartFrame label="項目別評価の平均">
      <RadarChart data={chartData} outerRadius="70%">
        <PolarGrid stroke="var(--border)" />
        <PolarAngleAxis dataKey="name" tick={tick} />
        <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(v, _n, item) => {
            const count = (item?.payload as { count?: number } | undefined)?.count ?? 0;
            return count === 0 ? ["未評価", "平均"] : [`${v}（${count}件）`, "平均"];
          }}
        />
        <Radar dataKey="value" stroke="var(--chart-2)" fill="var(--chart-2)" fillOpacity={0.35} />
      </RadarChart>
    </ChartFrame>
  );
}
