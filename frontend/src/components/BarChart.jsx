const PALETTE = ['#c9974c', '#8a6d3b', '#4c6a92', '#7a4c92', '#4c9268', '#92504c', '#5c5c5c'];

function colorFor(index) {
  return PALETTE[index % PALETTE.length];
}

/**
 * items: [{ label, value }], sorted desc by caller if desired.
 */
export default function BarChart({ items }) {
  const max = Math.max(1, ...items.map((i) => i.value));

  return (
    <div className="bar-chart">
      {items.map((item, i) => (
        <div className="bar-row" key={item.label}>
          <span className="bar-label">{item.label}</span>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{ width: `${Math.max(2, (item.value / max) * 100)}%`, background: colorFor(i) }}
            />
          </div>
          <span className="bar-value">{item.value}</span>
        </div>
      ))}
    </div>
  );
}
