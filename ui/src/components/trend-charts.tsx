import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DailyTrendPoint } from '../types/dashboard.types';
import { formatNumber, formatShortDate } from '../utils/format.utils';

interface TrendChartsProps {
  trends: DailyTrendPoint[];
  serviceLabel: string;
}

export const TrendCharts: React.FC<TrendChartsProps> = ({ trends, serviceLabel }) => {
  if (trends.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Performance trend charts"
      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Daily Weighted Error Rate (%)</h3>
            <p className="text-xs text-slate-500">
              {serviceLabel} · Total daily errors / total daily requests
            </p>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trends} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => `${v.toFixed(1)}%`}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                }}
                labelFormatter={(label: string) => `Date: ${label}`}
                formatter={(value: number, _name: string, props) => {
                  const point = props.payload as DailyTrendPoint;
                  return [
                    `${Number(value).toFixed(2)}% (${formatNumber(point.errors)} / ${formatNumber(
                      point.requests
                    )} req)`,
                    'Weighted Error Rate',
                  ];
                }}
              />
              <Area
                type="monotone"
                dataKey="weightedErrorRate"
                stroke="#e11d48"
                strokeWidth={2}
                fill="#ffe4e6"
                fillOpacity={0.55}
                connectNulls={false}
                dot={{ r: 2.5, fill: '#e11d48' }}
                activeDot={{ r: 4.5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Average Daily P95 Latency (ms)</h3>
            <p className="text-xs text-slate-500">
              {serviceLabel} · Mean of reported daily P95 values (missing days omitted)
            </p>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trends} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => `${v} ms`}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={58}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                }}
                labelFormatter={(label: string) => `Date: ${label}`}
                formatter={(value: number) => [`${Number(value).toFixed(1)} ms`, 'Avg Daily P95']}
              />
              <Line
                type="monotone"
                dataKey="avgDailyP95Ms"
                stroke="#4f46e5"
                strokeWidth={2}
                connectNulls={false}
                dot={{ r: 2.5, fill: '#4f46e5' }}
                activeDot={{ r: 4.5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
};
