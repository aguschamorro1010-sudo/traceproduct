'use client';

import type { Views } from '@traceproduct/contracts';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber } from '@/lib/format';

const series = [
  { key: 'qr', label: 'Código QR', color: '#126B63' },
  { key: 'link', label: 'Enlace', color: '#285DC5' },
] as const;

// Days are plain dates: format them in UTC so that no time zone shifts them.
const day = (
  value: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' },
) => new Intl.DateTimeFormat('es', { ...options, timeZone: 'UTC' }).format(new Date(value));

export function ViewsChart({ data, height = 260 }: { data: Views['days']; height?: number }) {
  return (
    <figure>
      <ul className="mb-3 flex gap-4 text-sm">
        {series.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-3 rounded-[3px]"
              style={{ background: color }}
            />
            {label}
          </li>
        ))}
      </ul>
      <div aria-hidden="true" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            accessibilityLayer={false}
            data={data}
            margin={{ top: 4, right: 0, bottom: 0, left: -20 }}
            maxBarSize={24}
          >
            <CartesianGrid vertical={false} stroke="#DCE5E1" />
            <XAxis
              dataKey="day"
              tickFormatter={(value: string) => day(value)}
              tick={{ fill: '#52645E', fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: '#DCE5E1' }}
              minTickGap={32}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: '#52645E', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ fill: '#F5F7F6' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as Views['days'][number] | undefined;
                if (!active || !point) return null;
                return (
                  <div className="rounded-control border border-line bg-surface p-3 text-sm shadow-lg">
                    <p className="mb-1 font-medium">{day(point.day, { dateStyle: 'medium' })}</p>
                    {series.map(({ key, label }) => (
                      <p key={key} className="flex justify-between gap-4">
                        {label} <span className="tabular-nums">{formatNumber(point[key])}</span>
                      </p>
                    ))}
                  </div>
                );
              }}
            />
            {series.map(({ key, color }, index) => (
              <Bar
                key={key}
                dataKey={key}
                stackId="views"
                fill={color}
                stroke="#FFFFFF"
                strokeWidth={1}
                radius={index === series.length - 1 ? [4, 4, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-8 items-center text-primary-dark underline underline-offset-4">
          Ver los datos en una tabla
        </summary>
        <div
          className="relative mt-2 max-h-64 overflow-auto"
          tabIndex={0}
          role="region"
          aria-label="Consultas por día"
        >
          <table className="w-full text-left [&_td]:border-t [&_td]:border-line [&_td]:py-1.5">
            <thead>
              <tr>
                <th className="font-medium">Día</th>
                <th className="font-medium">Código QR</th>
                <th className="font-medium">Enlace</th>
              </tr>
            </thead>
            <tbody>
              {data.map((point) => (
                <tr key={point.day}>
                  <td>{day(point.day, { dateStyle: 'medium' })}</td>
                  <td className="tabular-nums">{point.qr}</td>
                  <td className="tabular-nums">{point.link}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
