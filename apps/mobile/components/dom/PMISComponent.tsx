'use dom';

import { useState, useEffect } from 'react';

const API_BASE = 'https://txrpdb-backend.azurewebsites.net';

interface PMISRow {
  EFF_YEAR: number;
  RESPONSIBLE_DISTRICT: string | null;
  COUNTY: string | null;
  TX_SIGNED_HIGHWAY_RDBD_ID: string;
  TX_CONDITION_SCORE: number | null;
  TX_DISTRESS_SCORE: number | null;
  TX_RIDE_SCORE: number | null;
  TX_AADT_CURRENT: number | null;
  DETAILED_PAV_TYPE: string | null;
}

export default function PMISComponent({
  dom,
}: {
  dom?: import('expo/dom').DOMProps;
}) {
  const [selectedYear, setSelectedYear] = useState(2022);
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<PMISRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`${API_BASE}/db/pmis/pmis_by_year_table?year=${selectedYear}&resource_id=1`)
      .then(res => {
        if (!res.ok) throw new Error(`Server error ${res.status}`);
        return res.json();
      })
      .then(json => {
        setData(json.data ?? json);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, [selectedYear]);

  const filteredData = data.filter(item => {
    const q = searchQuery.toLowerCase();
    return (
      (item.TX_SIGNED_HIGHWAY_RDBD_ID ?? '').toLowerCase().includes(q) ||
      (item.COUNTY ?? '').toLowerCase().includes(q) ||
      (item.RESPONSIBLE_DISTRICT ?? '').toLowerCase().includes(q)
    );
  });

  const getScoreColor = (score: number | null) => {
    if (score == null) return '#9ca3af';
    if (score >= 80) return '#22c55e';
    if (score >= 60) return '#eab308';
    return '#ef4444';
  };

  const avgScore = filteredData.length
    ? Math.round(
        filteredData.reduce((acc, d) => acc + (d.TX_CONDITION_SCORE ?? 0), 0) /
          filteredData.length
      )
    : 0;

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>PMIS Data</h2>
        <p style={styles.subtitle}>Pavement Management Information System</p>
      </div>

      <div style={styles.filters}>
        <input
          type="text"
          placeholder="Search highway, county, or district..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={styles.searchInput}
        />
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          style={styles.yearSelect}
        >
          {[2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016].map(year => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
      </div>

      {!loading && !error && (
        <div style={styles.stats}>
          <div style={styles.statCard}>
            <span style={styles.statValue}>{filteredData.length.toLocaleString()}</span>
            <span style={styles.statLabel}>Segments</span>
          </div>
          <div style={styles.statCard}>
            <span style={{ ...styles.statValue, color: getScoreColor(avgScore) }}>{avgScore}</span>
            <span style={styles.statLabel}>Avg Condition</span>
          </div>
        </div>
      )}

      {loading && (
        <div style={styles.center}>
          <p style={styles.loadingText}>Loading {selectedYear} PMIS data...</p>
        </div>
      )}

      {error && (
        <div style={styles.center}>
          <p style={styles.errorText}>Error: {error}</p>
        </div>
      )}

      {!loading && !error && (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Highway</th>
                <th style={styles.th}>County</th>
                <th style={styles.th}>District</th>
                <th style={styles.th}>Distress</th>
                <th style={styles.th}>Ride</th>
                <th style={styles.th}>Overall</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.slice(0, 200).map((item, index) => (
                <tr key={index} style={index % 2 === 0 ? styles.trEven : styles.tr}>
                  <td style={styles.td}>{item.TX_SIGNED_HIGHWAY_RDBD_ID}</td>
                  <td style={styles.td}>{item.COUNTY ?? '—'}</td>
                  <td style={styles.td}>{item.RESPONSIBLE_DISTRICT ?? '—'}</td>
                  <td style={styles.td}>
                    <span style={{ ...styles.score, backgroundColor: getScoreColor(item.TX_DISTRESS_SCORE) }}>
                      {item.TX_DISTRESS_SCORE ?? '—'}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <span style={{ ...styles.score, backgroundColor: getScoreColor(item.TX_RIDE_SCORE) }}>
                      {item.TX_RIDE_SCORE ?? '—'}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <span style={{ ...styles.score, backgroundColor: getScoreColor(item.TX_CONDITION_SCORE) }}>
                      {item.TX_CONDITION_SCORE ?? '—'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredData.length > 200 && (
            <p style={styles.truncMsg}>Showing first 200 of {filteredData.length.toLocaleString()} segments. Refine your search to see more.</p>
          )}
        </div>
      )}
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
  center: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 48,
  },
  loadingText: {
    fontSize: 15,
    color: '#6b7280',
  },
  errorText: {
    fontSize: 14,
    color: '#dc2626',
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
  trEven: {
    borderBottom: '1px solid #f3f4f6',
    backgroundColor: '#fafafa',
  },
  td: {
    padding: '10px 16px',
    fontSize: 13,
    color: '#374151',
  },
  score: {
    display: 'inline-block',
    padding: '3px 8px',
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
    borderRadius: 4,
  },
  truncMsg: {
    marginTop: 12,
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'center',
  },
};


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
