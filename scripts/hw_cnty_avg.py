import pandas as pd
import numpy as np
import re

# Read both CSV files and combine them
print("Loading PMIS_2024_trimmed.csv...")
df_pmis = pd.read_csv("public/files/PMIS_2024_trimmed.csv", low_memory=False)
print(f"  -> {len(df_pmis)} records")

print("Loading Concrete_distresses-0.csv...")
df_concrete = pd.read_csv("public/files/Concrete_distresses-0.csv", low_memory=False)
print(f"  -> {len(df_concrete)} records")

# Combine both dataframes
print("Combining data...")
df = pd.concat([df_pmis, df_concrete], ignore_index=True)
print(f"  -> {len(df)} total records")

# Function to clean county names
def clean_county_name(county_name):
    """Clean county name by removing numbers, spaces, and dashes before the name and converting to proper case"""
    if pd.isna(county_name):
        return county_name
    
    # Remove numbers, spaces, and dashes at the beginning
    cleaned = re.sub(r'^[\d\s\-]+', '', str(county_name))
    
    # Convert to title case (first letter of each word capitalized)
    cleaned = cleaned.title()
    
    return cleaned

# Define the columns to calculate weighted averages for
score_columns = ['TX_CONDITION_SCORE', 'TX_DISTRESS_SCORE', 'TX_RIDE_SCORE', 'TX_AADT_CURRENT', 'TX_MAINTENANCE_COST_AMT']

# Function to calculate weighted average
def weighted_average(group, column, weight_col='TX_LENGTH'):
    """Calculate weighted average for a column using TX_LENGTH as weight"""
    if group[weight_col].sum() == 0:
        return np.nan
    result = (group[column] * group[weight_col]).sum() / group[weight_col].sum()
    return round(result, 2) if not pd.isna(result) else result

# Group by COUNTY and TX_SIGNED_HIGHWAY_RDBD_ID
grouped_data = []

print("Grouping by County and Highway...")
for (county, highway_id), group in df.groupby(['COUNTY', 'TX_SIGNED_HIGHWAY_RDBD_ID']):
    # Clean the county name
    cleaned_county = clean_county_name(county)
    
    # Calculate weighted averages for each score column
    row_data = {
        'COUNTY': cleaned_county,
        'TX_SIGNED_HIGHWAY_RDBD_ID': highway_id,
        'TX_LENGTH_TOTAL': round(group['TX_LENGTH'].sum(), 2),  # Total length for reference
        'SEGMENT_COUNT': len(group)  # Number of segments in this group
    }
    
    # Calculate weighted averages for each score column
    for col in score_columns:
        if col in group.columns:
            row_data[f'{col}'] = weighted_average(group, col)
        else:
            row_data[f'{col}'] = np.nan
    
    grouped_data.append(row_data)

# Create DataFrame from grouped data
result_df = pd.DataFrame(grouped_data)

# Sort by county and highway ID for better readability
result_df = result_df.sort_values(['COUNTY', 'TX_SIGNED_HIGHWAY_RDBD_ID'])

# Export to CSV
result_df.to_csv('public/files/hw_cnty_avg.csv', index=False)

print(f"\nData grouped and exported to hw_cnty_avg.csv")
print(f"Total groups: {len(result_df)}")
print(f"Columns in output: {result_df.columns.tolist()}")
print("\nSample of results:")
print(result_df.head(10))
