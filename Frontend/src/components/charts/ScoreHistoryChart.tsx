import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART, ChartTooltip, axisProps } from "./ChartCard";

export function ScoreHistoryChart({ data }: { data: { label: string; score: number; pass: boolean | null }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={CHART.grid} vertical={false} />
        <XAxis dataKey="label" {...axisProps} interval={0} tickFormatter={(v: string) => (v.length > 10 ? v.slice(0, 9) + "…" : v)} />
        <YAxis {...axisProps} width={36} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "#F1F5F9" }} />
        <ReferenceLine y={40} stroke={CHART.axis} strokeDasharray="4 4" label={{ value: "Pass mark (40)", position: "insideTopRight", fill: CHART.axis, fontSize: 11 }} />
        <Bar dataKey="score" name="Score" radius={[4, 4, 0, 0]} maxBarSize={36} animationDuration={600}>
          {data.map((d, i) => <Cell key={i} fill={d.pass === false ? CHART.danger : CHART.blue} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
