import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART, ChartTooltip, axisProps } from "./ChartCard";

export function ActivityChart({ data }: { data: { day: string; submissions: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="actFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART.blue} stopOpacity={0.18} />
            <stop offset="100%" stopColor={CHART.blue} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={CHART.grid} vertical={false} />
        <XAxis dataKey="day" {...axisProps} interval="preserveStartEnd" minTickGap={16} />
        <YAxis {...axisProps} allowDecimals={false} width={36} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: CHART.grid }} />
        <Area type="monotone" dataKey="submissions" name="Submissions" stroke={CHART.blue} strokeWidth={2} fill="url(#actFill)" dot={false} animationDuration={600} activeDot={{ r: 4, strokeWidth: 0 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function SubmissionsByExamChart({ data }: { data: { name: string; submissions: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barCategoryGap={8}>
        <CartesianGrid stroke={CHART.grid} horizontal={false} />
        <XAxis type="number" {...axisProps} allowDecimals={false} />
        <YAxis type="category" dataKey="name" {...axisProps} width={130} tickFormatter={(v: string) => (v.length > 18 ? v.slice(0, 17) + "…" : v)} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "#F1F5F9" }} />
        <Bar dataKey="submissions" name="Submissions" fill={CHART.navy} radius={[0, 4, 4, 0]} maxBarSize={22} animationDuration={600} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PassFailChart({ pass, fail }: { pass: number; fail: number }) {
  const total = pass + fail;
  const data = [
    { name: "Pass", value: pass, fill: CHART.success },
    { name: "Fail", value: fail, fill: CHART.danger },
  ];
  return (
    <div className="flex h-full items-center gap-6">
      <div className="relative h-full min-w-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="88%" paddingAngle={total > 0 && pass > 0 && fail > 0 ? 2 : 0} stroke="none" startAngle={90} endAngle={-270} animationDuration={600}>
              {data.map((d) => <Cell key={d.name} fill={d.fill} />)}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular">{total ? Math.round((pass / total) * 100) : 0}%</span>
          <span className="text-xs text-muted">pass rate</span>
        </div>
      </div>
      <ul className="w-28 shrink-0 space-y-3 text-sm">
        {data.map((d) => (
          <li key={d.name}>
            <div className="flex items-center gap-2 text-muted"><span className="size-2.5 rounded-sm" style={{ background: d.fill }} />{d.name}</div>
            <div className="mt-0.5 pl-[18px] text-lg font-semibold tabular">{d.value}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ExamPerformanceChart({ data }: { data: { name: string; average: number; evaluations: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={CHART.grid} vertical={false} />
        <XAxis dataKey="name" {...axisProps} interval={0} tickFormatter={(v: string) => (v.length > 12 ? v.slice(0, 11) + "…" : v)} />
        <YAxis {...axisProps} width={36} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "#F1F5F9" }} />
        <Bar dataKey="average" name="Average score" fill={CHART.blue} radius={[4, 4, 0, 0]} maxBarSize={40} animationDuration={600} />
      </BarChart>
    </ResponsiveContainer>
  );
}
