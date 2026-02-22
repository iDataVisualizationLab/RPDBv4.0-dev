'use dom';

import { useState } from 'react';

interface TrafficData {
  highway: string;
  aadt: number;
  trucks: number;
  county: string;
  trend: 'up' | 'down' | 'stable';
}

// Sample traffic data for demo
const sampleData: TrafficData[] = [
  { highway: 'IH-35', aadt: 245000, trucks: 18, county: 'Travis', trend: 'up' },
  { highway: 'IH-10', aadt: 198000, trucks: 22, county: 'Harris', trend: 'stable' },
  { highway: 'US-290', aadt: 156000, trucks: 15, county: 'Harris', trend: 'up' },
  { highway: 'SH-130', aadt: 42000, trucks: 28, county: 'Travis', trend: 'up' },
  { highway: 'IH-20', aadt: 89000, trucks: 25, county: 'Tarrant', trend: 'down' },
  { highway: 'US-59', aadt: 134000, trucks: 19, county: 'Harris', trend: 'stable' },
];

export default function TrafficComponent({
  dom,
}: {
  dom?: import('expo/dom').DOMProps;
}) {
  const [sortBy, setSortBy] = useState<'aadt' | 'trucks'>('aadt');

  const sortedData = [...sampleData].sort((a, b) => b[sortBy] - a[sortBy]);

  const formatNumber = (num: number) => {
    return num.toLocaleString();
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return '📈';
      case 'down': return '📉';
      default: return '➡️';
    }
  };

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case 'up': return '#22c55e';
      case 'down': return '#ef4444';
      default: return '#6b7280';
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>Traffic Data</h2>
        <p style={styles.subtitle}>Annual Average Daily Traffic (AADT)</p>
      </div>

      <div style={styles.sortButtons}>
        <button
          style={{
            ...styles.sortButton,
            ...(sortBy === 'aadt' ? styles.sortButtonActive : {}),
          }}
          onClick={() => setSortBy('aadt')}
        >
          Sort by AADT
        </button>
        <button
          style={{
            ...styles.sortButton,
            ...(sortBy === 'trucks' ? styles.sortButtonActive : {}),
          }}
          onClick={() => setSortBy('trucks')}
        >
          Sort by Trucks %
        </button>
      </div>

      <div style={styles.summary}>
        <div style={styles.summaryCard}>
          <div style={styles.summaryIcon}>🚗</div>
          <div>
            <div style={styles.summaryValue}>
              {formatNumber(sampleData.reduce((acc, d) => acc + d.aadt, 0))}
            </div>
            <div style={styles.summaryLabel}>Total Daily Traffic</div>
          </div>
        </div>
      </div>

      <div style={styles.cardList}>
        {sortedData.map((item, index) => (
          <div key={index} style={styles.card}>
            <div style={styles.cardHeader}>
              <span style={styles.highway}>{item.highway}</span>
              <span style={{ color: getTrendColor(item.trend) }}>
                {getTrendIcon(item.trend)}
              </span>
            </div>
            <div style={styles.cardBody}>
              <div style={styles.metric}>
                <span style={styles.metricValue}>{formatNumber(item.aadt)}</span>
                <span style={styles.metricLabel}>AADT</span>
              </div>
              <div style={styles.metric}>
                <span style={styles.metricValue}>{item.trucks}%</span>
                <span style={styles.metricLabel}>Trucks</span>
              </div>
            </div>
            <div style={styles.cardFooter}>
              <span style={styles.county}>📍 {item.county} County</span>
            </div>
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
