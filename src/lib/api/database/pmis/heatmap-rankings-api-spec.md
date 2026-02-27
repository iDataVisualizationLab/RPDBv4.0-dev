# Heatmap Rankings API Specification

Pre-computed rankings for the Highway Heatmaps page. The frontend currently loads all PMIS data (~150k+ records from 2 CSV files), computes rankings client-side for all ~450+ highway-county pairs, then paginates. These endpoints allow the backend to pre-compute rankings and serve paginated results.

The ranking formulas to replicate are in `src/lib/highway-heatmap/rankingMechanism.ts`.

---

## Endpoint 1: `GET /db/pmis/heatmap-rankings`

Returns a **paginated** list of pre-computed rankings.

### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `resource_id` | int | yes | - | Auth/permission context |
| `view_type` | string | yes | - | `'county'` or `'district'` |
| `mechanism_id` | string | yes | - | One of: `'alpha-az'`, `'sum-of-differences'`, `'improvement-over-time'`, `'improvement-per-cost'`, `'condition-aadt-exposure'` |
| `metric_key` | string | yes | - | One of: `'condition'`, `'distress'`, `'ride'`, `'aadt'`, `'cost'`, `'none'` (for alpha-az) |
| `sort_order` | string | no | `'desc'` | `'asc'` or `'desc'` |
| `search` | string | no | null | Free-text filter on highway/location name (server-side `LIKE '%term%'`) |
| `page` | int | no | 1 | 1-based page number |
| `page_size` | int | no | 20 | Items per page |

### Response

```json
{
  "data": {
    "items": [
      {
        "rank": 1,
        "highway": "IH 0035 1",
        "location": "Williamson",
        "score": 1234.56,
        "hasScore": true,
        "avgCondition": 72.5,
        "avgDistress": 68.3,
        "avgRide": 3.2,
        "avgAadt": 45000,
        "avgCost": 125000
      }
    ],
    "totalCount": 458,
    "page": 1,
    "pageSize": 20,
    "totalPages": 23
  }
}
```

### Field Descriptions

| Field | Description |
|-------|-------------|
| `rank` | 1-based rank within the current ordering |
| `highway` | `TX_SIGNED_HIGHWAY_RDBD_ID` value (e.g. `"IH 0035 1"`) |
| `location` | Formatted county or district name (e.g. `"Williamson"`, `"Austin"`) — no numeric prefix |
| `score` | The computed ranking score for this mechanism+metric combination |
| `hasScore` | `false` if score could not be computed (e.g. no data, division by zero) |
| `avgCondition` | Average `TX_CONDITION_SCORE` across all segments for this highway-location pair |
| `avgDistress` | Average `TX_DISTRESS_SCORE` |
| `avgRide` | Average `TX_RIDE_SCORE` |
| `avgAadt` | Average `TX_AADT_CURRENT` |
| `avgCost` | Average `TX_MAINTENANCE_COST_AMT` |

### Pre-computation Requirements (30 orderings total)

| Mechanism | Metrics | View Types | Combinations |
|-----------|---------|------------|--------------|
| `sum-of-differences` | condition, distress, ride, aadt, cost | county, district | 10 |
| `improvement-over-time` | condition, distress, ride, aadt, cost | county, district | 10 |
| `improvement-per-cost` | condition, distress, ride | county, district | 6 |
| `condition-aadt-exposure` | (fixed) | county, district | 2 |
| `alpha-az` | none | county, district | 2 |

### Mechanism Descriptions

- **`alpha-az`**: Alphabetical sort by highway name, then location. Metric is `'none'`. Score is 0 for all rows.
- **`sum-of-differences`**: Absolute sum of year-over-year differences, per span, weighted by span length. See `makeSumOfDifferences()` in `rankingMechanism.ts`.
- **`improvement-over-time`**: Net change (latest − earliest) per span, weighted by span length. See `makeImprovementOverTime()`.
- **`improvement-per-cost`**: (span length × net change) / total cost over the same year window. Only valid for condition, distress, ride metrics. See `makeImprovementPerCost()`.
- **`condition-aadt-exposure`**: (span length × deficiency × ln(1+AADT)). Deficiency = max(0, 100 − latest condition). See `makeConditionAadtExposure()`.

---

## Endpoint 2: `POST /db/pmis/heatmap-segments`

Returns raw segment data for specific highway-location pairs (used by MiniSegmentChart rendering).

### Parameters

| Parameter | Location | Type | Required | Description |
|-----------|----------|------|----------|-------------|
| `resource_id` | query | int | yes | Auth context |
| body | body | JSON | yes | See below |

### Request Body

```json
{
  "viewType": "county",
  "pairs": [
    { "highway": "IH 0035 1", "location": "Williamson" },
    { "highway": "US 0290 1", "location": "Travis" }
  ]
}
```

- `viewType`: `"county"` or `"district"` — determines which location field to match against
- `pairs`: Array of highway-location pairs to fetch segments for (typically 20, matching one page)

### Response

```json
{
  "data": [
    {
      "EFF_YEAR": 2022,
      "TX_SIGNED_HIGHWAY_RDBD_ID": "IH 0035 1",
      "LOCATION_NAME": "Williamson",
      "TX_BEG_REF_MARKER_NBR": "123",
      "TX_BEG_REF_MRKR_DISP": 0.25,
      "TX_END_REF_MARKER_NBR": "124",
      "TX_END_REF_MARKER_DISP": 0,
      "TX_LENGTH": 0.5,
      "TX_CONDITION_SCORE": 75,
      "TX_DISTRESS_SCORE": 80,
      "TX_RIDE_SCORE": 3.1,
      "TX_AADT_CURRENT": 45000,
      "TX_MAINTENANCE_COST_AMT": 12000,
      "RESPONSIBLE_DISTRICT": "Austin",
      "COUNTY": "246 - WILLIAMSON"
    }
  ]
}
```

### Notes

- `LOCATION_NAME` is the formatted (no numeric prefix) county or district name, matching the `location` field from the rankings endpoint.
- The response shape for each row matches `PmisTableRow` (from `src/lib/api/database/pmis/pmis.ts`) with the addition of `LOCATION_NAME`.
- The frontend groups segments by `TX_SIGNED_HIGHWAY_RDBD_ID + LOCATION_NAME` to build per-row chart data.
- All segment records across all years should be returned for each pair (needed for temporal charts).
