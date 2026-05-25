import React, { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

const COLORS = ['#0d6efd', '#20c997', '#fd7e14', '#dc3545', '#6f42c1'];

const TrendsChart = ({ series }) => {

  const chartData = useMemo(() => {
    if (!series || series.length === 0 || !series[0]?.points) return [];

    return series[0].points.map((_, index) => {
      const dataPoint = { date: series[0].points[index].date };
      
      series.forEach((s) => {
        dataPoint[s.keyword] = s.points[index]?.value || 0;
      });
      
      return dataPoint;
    });
  }, [series]);

  if (!series || series.length === 0) {
    return <p className="text-muted small mb-0">Немає даних для побудови графіка.</p>;
  }

  return (
    <div className="trends-chart-container" style={{ width: '100%', height: '400px', marginTop: '20px' }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={chartData}
          margin={{ top: 20, right: 30, left: -20, bottom: 5 }}
        >
      
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e0e0e0" />
          
          <XAxis 
            dataKey="date" 
            tick={{ fontSize: 12, fill: '#6c757d' }} 
            tickMargin={10} 
            minTickGap={30}
          />
          
        
          <YAxis 
            domain={[0, 100]} 
            tick={{ fontSize: 12, fill: '#6c757d' }} 
            axisLine={false}
            tickLine={false}
          />
          
      
          <Tooltip 
            contentStyle={{ borderRadius: '8px', border: '1px solid #dee2e6', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}
            labelStyle={{ fontWeight: 'bold', color: '#495057', marginBottom: '5px' }}
          />
          
      
          <Legend wrapperStyle={{ paddingTop: '20px' }} />

      
          {series.map((s, index) => (
            <Line
              key={s.keyword}
              type="monotone"
              dataKey={s.keyword}
              name={s.keyword}
              stroke={COLORS[index % COLORS.length]}
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 6, strokeWidth: 0 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default TrendsChart;