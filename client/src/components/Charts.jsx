import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { inr, inrCompact } from "../utils/format";

const axis = { fontSize: 11, fill: "#64748b" };
const grid = <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />;
const tooltipStyle = { borderRadius: 10, border: "1px solid #e2e8f0", boxShadow: "0 8px 24px rgba(15,23,42,.08)", fontSize: 12 };

export function VolumeChart({ data, height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="vol" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4f46e5" stopOpacity={0.35} />
            <stop offset="1" stopColor="#4f46e5" stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
        <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={inrCompact} width={64} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [inr(v, false), "Payout volume"]} />
        <Area type="monotone" dataKey="volume" stroke="#4f46e5" strokeWidth={2} fill="url(#vol)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function SuccessRateChart({ data, height = 220 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        {grid}
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
        <YAxis tick={axis} tickLine={false} axisLine={false} domain={[80, 100]} tickFormatter={(v) => `${v}%`} width={44} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, "Success rate"]} />
        <Line type="monotone" dataKey="successRate" stroke="#059669" strokeWidth={2} dot={false} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function RevenueChart({ data, height = 220 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        {grid}
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
        <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={inrCompact} width={56} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [inr(v), n === "platformFees" ? "Platform revenue" : "Bank fees"]} />
        <Bar dataKey="platformFees" stackId="a" fill="#4f46e5" radius={[0, 0, 0, 0]} />
        <Bar dataKey="bankFees" stackId="a" fill="#a5b4fc" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

const PIE_COLORS = ["#4f46e5", "#0891b2", "#059669", "#d97706", "#db2777", "#7c3aed", "#64748b"];
export function SharePie({ data, height = 220, valueLabel = "Volume" }) {
  return (
    <div className="pie">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="none">
            {data.map((_, i) => (
              <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => [inr(v, false), valueLabel]} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="legend">
        {data.map((d, i) => (
          <li key={d.name}>
            <i style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
            <span>{d.name}</span>
            <b>{inrCompact(d.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
