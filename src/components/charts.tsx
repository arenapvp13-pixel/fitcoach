import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine } from 'recharts';

// Gráficos de série única: cor de destaque, sem legenda, grade discreta e tooltip ao tocar/passar o mouse.
const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: false } as const;
const tip = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12, color: 'var(--text)' },
  labelStyle: { color: 'var(--muted)' },
  cursor: { stroke: 'var(--muted)', strokeDasharray: '3 3' },
};

export function TrendLine({ data, unit, goal, color = 'var(--accent)', height = 200 }: { data: { label: string; value: number }[]; unit: string; goal?: number; color?: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="label" {...axis} minTickGap={16} />
        <YAxis {...axis} domain={['auto', 'auto']} width={44} />
        <Tooltip {...tip} formatter={(v) => [`${String(v).replace('.', ',')} ${unit}`, '']} separator="" />
        {goal !== undefined && <ReferenceLine y={goal} stroke="var(--muted)" strokeDasharray="4 4" label={{ value: `meta ${goal}`, position: 'insideTopRight', fill: 'var(--muted)', fontSize: 11 }} />}
        <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={{ r: 3, fill: color, stroke: 'var(--surface)', strokeWidth: 2 }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Bars({ data, unit, goal, color = 'var(--accent)', height = 180 }: { data: { label: string; value: number }[]; unit: string; goal?: number; color?: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap="25%">
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} width={44} />
        <Tooltip {...tip} cursor={{ fill: 'var(--surface-2)' }} formatter={(v) => [`${Number(v).toLocaleString('pt-BR')} ${unit}`, '']} separator="" />
        {goal !== undefined && <ReferenceLine y={goal} stroke="var(--muted)" strokeDasharray="4 4" />}
        <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
