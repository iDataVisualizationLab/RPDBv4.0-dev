'use dom';

import { useState, useEffect } from 'react';

const API_BASE = 'https://txrpdb-backend.azurewebsites.net';
const LATEST_YEAR = 2023;

interface TrafficRow {
  highway: string;
  maxAadt: number;
  avgCondition: number;
  county: string;
}

function aggregateByHighway(rows: any[]): TrafficRow[] {
  const map = new Map<string, { aadtSum: number; aadtMax: number; condSum: number; count: number; county: string }>();
  for (const r of rows) {
    const hw = r.TX_SIGNED_HIGHWAY_RDBD_ID ?? 'Unknown';
    const aadt = Number(r.TX_AADT_CURRENT) || 0;
    const cond = Number(r.TX_CONDITION_SCORE) || 0;
    const county = r.COUNTY ?? '';
    const existing = map.get(hw);
    if (existing) {
      existing.aadtMax = Math.max(existing.aadtMax, aadt);
      existing.condSum += cond;
      existing.count += 1;
    } else {
      map.set(hw, { aadtSum: aadt, aadtMax: aadt, condSum: cond, count: 1, county });
    }
  }
  return Array.from(map.entries())
    .map(([highway, v]) => ({
      highway,
      maxAadt: v.aadtMax,
      avgCondition: v.count > 0 ? Math.round(v.condSum / v.count) : 0,
      county: v.county,
    }))
    .sort((a, b) => b.maxAadt - a.maxAadt)
    .slice(0, 25);
}

export default function TrafficComponent({
  dom,
}: {
  dom?: import('expo/dom').DOMProps;
}) {
  const [rows, setRows] = useState<TrafficRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'aadt' | 'condition'>('aadt');

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`${API_BASE}/db/pmis/pmis_by_year_table?year=${LATEST_YEAR}&resource_id=1`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        const data = json?.data ?? json;
        const aggregated = aggregateByHighway(Array.isArray(data) ? data : []);
        setRows(aggregated);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const sorted = [...rows].sort((a, b) =>
    sortBy === 'aadt' ? b.maxAadt - a.maxAadt : b.avgCondition - a.avgCondition
  );

  const formatNumber = (num: number) => num.toLocaleString();

  const conditionColor = (score: number) => {
    if (score >= 90) return '#15803d';
    if (score >= 70) return '#22c55e';
    if (score >= 50) return '#eab308';
    if (score >= 35) return '#f97316';
    return '#ef4444';
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', flexDirection: 'column', gap: 12 }}>
        <div style={{ width: 36, height: 36, border: '3px solid #e5e7eb', borderTopColor: '#2563eb', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ color: '#6b7280', fontSize: 14 }}>Loading traffic data...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 32, textAlign: 'center' }}>
        <p style={{ color: '#ef4444', fontSize: 14 }}>Failed to load traffic data: {error}</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>Traffic Data</h2>
        <p style={styles.subtitle}>Top highways by AADT · {LATEST_YEAR} PMIS data</p>
      </div>

      <div style={styles.sortButtons}>
        <button
          style={{ ...styles.sortButton, ...(sortBy === 'aadt' ? styles.sortButtonActive : {}) }}
          onClick={() => setSortBy('aadt')}
        >
          Sort by AADT
        </button>
        <button
          style={{ ...styles.sortButton, ...(sortBy === 'condition' ? styles.sortButtonActive : {}) }}
          onClick={() => setSortBy('condition')}
        >
          Sort by Condition
        </button>
      </div>

      <div style={styles.summary}>
        <div style={styles.summaryCard}>
          <div style={styles.summaryIcon}>🚗</div>
          <div>
            <div style={styles.summaryValue}>{formatNumber(sorted[0]?.maxAadt ?? 0)}</div>
            <div style={styles.summaryLabel}>Highest AADT — {sorted[0]?.highway ?? ''}</div>
          </div>
        </div>
      </div>

      <div style={styles.cardList}>
        {sorted.map((item, index) => (
          <div key={index} style={styles.card}>
            <div style={styles.cardHeader}>
              <span style={styles.highway}>{item.highway}</span>
              <span style={{ fontSize: 12, color: '#6b7280' }}>#{index + 1}</span>
            </div>
            <div style={styles.cardBody}>
              <div style={styles.metric}>
                <span style={styles.metricValue}>{formatNumber(item.maxAadt)}</span>
                <span style={styles.metricLabel}>AADT</span>
              </div>
              <div style={styles.metric}>
                <span style={{ ...styles.metricValue, color: conditionColor(item.avgCondition) }}>
                  {item.avgCondition}
                </span>
                <span style={styles.metricLabel}>Avg Condition</span>
              </div>
            </div>
            {item.county ? (
              <div style={styles.cardFooter}>
                <span style={styles.county}>📍 {item.county} County</span>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    width: '100%',
    minHeight: '100%',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    backgroundColor: '#f9fafb',
    paddingBottom: 20,
  },
  header: {
    padding: 16,
    backgroundColor: '#fff',
    borderBottom: '1px solid #e5e7eb',
  },
  title: {
    margin: 0,
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  subtitle: {
    margin: '4px 0 0 0',
    fontSize: 14,
    color: '#6b7280',
  },
  sortButtons: {
    display: 'flex',
    gap: 12,
    padding: 16,
  },
  sortButton: {
    flex: 1,
    padding: '10px 16px',
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
    backgroundColor: '#fff',
    border: '1px solid #d1d5db',
    borderRadius: 8,
    cursor: 'pointer',
  },
  sortButtonActive: {
    color: '#2563eb',
    backgroundColor: '#eff6ff',
    borderColor: '#2563eb',
  },
  summary: {
    padding: '0 16px 16px',
  },
  summaryCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    backgroundColor: '#2563eb',
    borderRadius: 12,
    color: '#fff',
  },
  summaryIcon: {
    fontSize: 32,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  summaryLabel: {
    fontSize: 14,
    opacity: 0.9,
  },
  cardList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    padding: '0 16px',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  highway: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  cardBody: {
    display: 'flex',
    gap: 24,
    marginBottom: 12,
  },
  metric: {
    display: 'flex',
    flexDirection: 'column',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#2563eb',
  },
  metricLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  cardFooter: {
    paddingTop: 12,
    borderTop: '1px solid #f3f4f6',
  },
  county: {
    fontSize: 14,
    color: '#6b7280',
  },
};
