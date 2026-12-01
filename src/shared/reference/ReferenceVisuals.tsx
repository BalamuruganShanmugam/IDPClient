const ICONS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  docs: 'M6 2h8l5 5v15H6zM14 2v5h5',
  review: 'M4 5h16v14H4zM8 10h8M8 14h5',
  studio: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z',
  monitor: 'M3 12h4l3-8 4 16 3-8h4',
  analytics: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  plug: 'M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4',
  admin: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  search: 'M11 11a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm10 10-4.3-4.3',
  sun: 'M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  upload: 'M12 16V4M6 10l6-6 6 6M4 20h16',
  ai: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z',
  close: 'M6 6l12 12M18 6 6 18',
  arrowRight: 'M5 12h14M13 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  rotate: 'M4 4v6h6M20 20v-6h-6M6.5 17.5A8 8 0 0 1 17.5 6.5L20 4m-3 0h3v3',
  crop: 'M7 3v4M3 7h4M17 21v-4m0 4h4m-4-18h4v4M3 17h4v4',
} as const;

export type ReferenceIconName = keyof typeof ICONS;

export function ReferenceIcon({ name }: { name: ReferenceIconName }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function LineChart({ values, labels, width = 360, height = 140 }: { values: number[]; labels: string[]; width?: number; height?: number; }) {
  // A flat series (all zero, or all equal) still needs a non-empty scale.
  const top = Math.max(...values) * 1.15;
  const mn = Math.min(...values) * 0.85;
  const mx = top > mn ? top : mn + 1;
  const xAt = (index: number) => 34 + index * ((width - 48) / (values.length - 1));
  const yAt = (value: number) => height - 24 - ((value - mn) / (mx - mn)) * (height - 44);
  const points = values.map((value, index) => [xAt(index), yAt(value)] as const);
  const path = points.map((point, index) => `${index ? 'L' : 'M'}${point[0].toFixed(1)} ${point[1].toFixed(1)}`).join(' ');
  const ticks = [mn, (mn + mx) / 2, mx].map((tick) => (
    <g key={tick}>
      <line x1="34" x2={width - 14} y1={yAt(tick)} y2={yAt(tick)} stroke="var(--line)" />
      <text x="2" y={yAt(tick) + 3}>{Math.round(tick)}</text>
    </g>
  ));

  return (
    <svg className="ch" viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Trend chart">
      {ticks}
      <path d={`${path} L${points.at(-1)?.[0]} ${height - 24} L${points[0]?.[0]} ${height - 24}Z`} fill="var(--accent-soft)" />
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
      <circle cx={points.at(-1)?.[0]} cy={points.at(-1)?.[1]} r="4" fill="var(--accent)" />
      {labels.map((label, index) => (index % Math.ceil(labels.length / 6) === 0 ? <text key={`${label}-${index}`} x={xAt(index) - 8} y={height - 8}>{label}</text> : null))}
    </svg>
  );
}

export function BarsChart({ items, width = 360 }: { items: Array<[string, number, string?]>; width?: number; }) {
  const rowHeight = 26;
  const maxValue = Math.max(1, ...items.map((item) => item[1]));
  return (
    <svg className="ch" viewBox={`0 0 ${width} ${items.length * rowHeight + 6}`} width="100%" role="img" aria-label="Bar chart">
      {items.map((item, index) => (
        <g key={item[0]}>
          <text x="0" y={index * rowHeight + 16} style={{ fill: 'var(--fg)' }}>{item[0]}</text>
          <rect x="110" y={index * rowHeight + 5} width={(width - 160) * item[1] / maxValue} height="14" rx="4" fill={item[2] ?? 'var(--accent)'} />
          <text x={116 + (width - 160) * item[1] / maxValue} y={index * rowHeight + 16}>{item[1]}%</text>
        </g>
      ))}
    </svg>
  );
}

export function DonutChart({ items }: { items: Array<[string, number]>; }) {
  const total = items.reduce((sum, item) => sum + item[1], 0);
  let angleStart = -Math.PI / 2;
  const colors = ['var(--accent)', 'var(--ai)', 'var(--ok)', 'var(--warn)', 'var(--bad)', 'var(--muted)'];
  const arcs = items.map((item, index) => {
    const angleEnd = angleStart + item[1] / total * 2 * Math.PI;
    const point = (angle: number, radius: number) => [60 + radius * Math.cos(angle), 60 + radius * Math.sin(angle)] as const;
    const [x0, y0] = point(angleStart, 50);
    const [x1, y1] = point(angleEnd, 50);
    const [x2, y2] = point(angleEnd, 32);
    const [x3, y3] = point(angleStart, 32);
    const largeArc = angleEnd - angleStart > Math.PI ? 1 : 0;
    const path = `M${x0} ${y0}A50 50 0 ${largeArc} 1 ${x1} ${y1}L${x2} ${y2}A32 32 0 ${largeArc} 0 ${x3} ${y3}Z`;
    angleStart = angleEnd;
    return <path key={item[0]} d={path} fill={colors[index]} />;
  });

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
      <svg viewBox="0 0 120 120" width="120" role="img" aria-label="Share by source">
        {arcs}
      </svg>
      <div className="list" style={{ flex: 1, minWidth: 130 }}>
        {items.map((item, index) => (
          <div key={item[0]} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <i style={{ width: 10, height: 10, borderRadius: 3, background: colors[index], display: 'inline-block' }} />
            {item[0]}
            <b style={{ marginLeft: 'auto' }}>{item[1]}%</b>
          </div>
        ))}
      </div>
    </div>
  );
}
