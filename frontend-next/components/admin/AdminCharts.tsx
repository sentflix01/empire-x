'use client';
/**
 * Admin overview charts (audit NB-335). recharts is large, so views/Admin.tsx
 * loads this file with next/dynamic only when there is chart data to draw;
 * the other admin tabs never download it.
 */
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell,
} from 'recharts';
import { HEX } from '@/lib/colorTokens';

const ORDER_COLORS: Record<string, string> = { paid: HEX.success, processing: HEX.warning, completed: HEX.primary, cancelled: HEX.destructive, pending: HEX.muted };

export function RevenueAreaChart({ data }: { data: Array<{ date?: string; revenue?: number }> }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor={HEX.primary} stopOpacity={0.3} />
            <stop offset="95%" stopColor={HEX.primary} stopOpacity={0}   />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={HEX.border} />
        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d: string) => d?.slice(5)} />
        <YAxis tick={{ fontSize: 10 }} width={48} tickFormatter={(v: number) => v >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(v)} />
        <Tooltip formatter={(v, n) => [Number(v).toLocaleString(), n === 'revenue' ? 'Revenue' : 'Orders']} />
        <Area type="monotone" dataKey="revenue" stroke={HEX.primary} fill="url(#revGrad)" strokeWidth={2} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function OrdersDonut({ data }: { data: Array<{ name: string; value: number }> }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
          {data.map((entry) => (
            <Cell key={entry.name} fill={ORDER_COLORS[entry.name] ?? HEX.muted} />
          ))}
        </Pie>
        <Tooltip />
      </PieChart>
    </ResponsiveContainer>
  );
}
