import { Bar, BarChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

type ChartProps = {
  variant: 'line' | 'bar'
  data: Array<Record<string, string | number | null>>
  dataKey: string
  tall?: boolean
  color?: string
}

export default function WeatherCharts({ variant, data, dataKey, tall = false, color = '#38BDF8' }: ChartProps) {
  return (
    <div className={`${tall ? 'chart tall' : 'chart'} ${variant === 'bar' ? 'compact-chart' : ''}`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
        {variant === 'bar'
          ? <BarChart data={data}><Tooltip /><Bar dataKey={dataKey} fill={color} radius={4} /></BarChart>
          : <LineChart data={data}><XAxis dataKey="time" tick={{ fill: '#94A3B8', fontSize: 11 }} /><YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} /><Tooltip /><Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={3} dot={false} /></LineChart>}
      </ResponsiveContainer>
    </div>
  )
}
