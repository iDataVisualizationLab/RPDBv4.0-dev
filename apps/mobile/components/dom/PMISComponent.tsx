'use dom';

import { useState } from 'react';

interface PMISData {
  highway: string;
  county: string;
  distressScore: number;
  rideScore: number;
  conditionScore: number;
  year: number;
}

// Sample PMIS data for demo
const sampleData: PMISData[] = [
  { highway: 'IH-35', county: 'Travis', distressScore: 85, rideScore: 78, conditionScore: 82, year: 2022 },
  { highway: 'US-290', county: 'Harris', distressScore: 72, rideScore: 68, conditionScore: 70, year: 2022 },
  { highway: 'SH-130', county: 'Williamson', distressScore: 91, rideScore: 88, conditionScore: 90, year: 2022 },
  { highway: 'IH-10', county: 'Bexar', distressScore: 65, rideScore: 62, conditionScore: 64, year: 2022 },
  { highway: 'US-59', county: 'Harris', distressScore: 78, rideScore: 75, conditionScore: 77, year: 2022 },
];

export default function PMISComponent({
  dom,
}: {
  dom?: import('expo/dom').DOMProps;
}) {
  const [selectedYear, setSelectedYear] = useState(2022);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredData = sampleData.filter(item => 
    item.highway.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.county.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#22c55e';
    if (score >= 60) return '#eab308';
    return '#ef4444';
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>PMIS Data</h2>
        <p style={styles.subtitle}>Pavement Management Information System</p>
      </div>

      <div style={styles.filters}>
        <input
          type="text"
          placeholder="Search highway or county..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={styles.searchInput}
        />
        <select 
          value={selectedYear} 
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          style={styles.yearSelect}
        >
          {[2022, 2021, 2020, 2019, 2018].map(year => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
      </div>

      <div style={styles.stats}>
        <div style={styles.statCard}>
          <span style={styles.statValue}>{filteredData.length}</span>
          <span style={styles.statLabel}>Highways</span>
        </div>
        <div style={styles.statCard}>
          <span style={styles.statValue}>
            {Math.round(filteredData.reduce((acc, d) => acc + d.conditionScore, 0) / filteredData.length)}
          </span>
          <span style={styles.statLabel}>Avg Score</span>
        </div>
      </div>

      <div style={styles.tableContainer}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Highway</th>
              <th style={styles.th}>County</th>
              <th style={styles.th}>Distress</th>
              <th style={styles.th}>Ride</th>
              <th style={styles.th}>Overall</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.map((item, index) => (
              <tr key={index} style={styles.tr}>
                <td style={styles.td}>{item.highway}</td>
                <td style={styles.td}>{item.county}</td>
                <td style={styles.td}>
                  <span style={{ ...styles.score, backgroundColor: getScoreColor(item.distressScore) }}>
                    {item.distressScore}
                  </span>
                </td>
                <td style={styles.td}>
                  <span style={{ ...styles.score, backgroundColor: getScoreColor(item.rideScore) }}>
                    {item.rideScore}
                  </span>
                </td>
                <td style={styles.td}>
                  <span style={{ ...styles.score, backgroundColor: getScoreColor(item.conditionScore) }}>
                    {item.conditionScore}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
  filters: {
    display: 'flex',
    gap: 12,
    padding: 16,
    backgroundColor: '#fff',
    borderBottom: '1px solid #e5e7eb',
  },
  searchInput: {
    flex: 1,
    padding: '10px 14px',
    fontSize: 14,
    border: '1px solid #d1d5db',
    borderRadius: 8,
    outline: 'none',
  },
  yearSelect: {
    padding: '10px 14px',
    fontSize: 14,
    border: '1px solid #d1d5db',
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  stats: {
    display: 'flex',
    gap: 12,
    padding: 16,
  },
  statCard: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2563eb',
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  tableContainer: {
    padding: '0 16px 16px',
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  th: {
    padding: '12px 16px',
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textAlign: 'left',
    backgroundColor: '#f9fafb',
    borderBottom: '1px solid #e5e7eb',
  },
  tr: {
    borderBottom: '1px solid #f3f4f6',
  },
  td: {
    padding: '12px 16px',
    fontSize: 14,
    color: '#374151',
  },
  score: {
    display: 'inline-block',
    padding: '4px 8px',
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
    borderRadius: 4,
  },
};
