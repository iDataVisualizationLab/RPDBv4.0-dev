import pandas as pd
import os

print("=" * 60)
print("PMIS Data Merger - Merging PMIS.csv and PMIS_2024.csv")
print("=" * 60)

# Define file paths
base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
file1_path = os.path.join(base_dir, 'public', 'files', 'PMIS.csv')
file2_path = os.path.join(base_dir, 'public', 'files', 'PMIS_2024.csv')
output_path = os.path.join(base_dir, 'public', 'files', 'PMIS_merged.csv')

# Load both CSV files
print("\n1. Loading PMIS.csv...")
df1 = pd.read_csv(file1_path, low_memory=False)
print(f"   Loaded {len(df1):,} rows with {len(df1.columns)} columns")
print(f"   Columns: {list(df1.columns)[:5]}... (showing first 5)")

print("\n2. Loading PMIS_2024.csv...")
df2 = pd.read_csv(file2_path, low_memory=False)
print(f"   Loaded {len(df2):,} rows with {len(df2.columns)} columns")
print(f"   Columns: {list(df2.columns)[:5]}... (showing first 5)")

# Identify key columns for duplicate detection
key_columns = [
    'EFF_YEAR',
    'TX_SIGNED_HIGHWAY_RDBD_ID',
    'TX_BEG_REF_MARKER_NBR',
    'TX_BEG_REF_MRKR_DISP',
    'TX_END_REF_MARKER_NBR',
    'TX_END_REF_MARKER_DISP',
    'MAINT_SECTION'
]

# Check which key columns exist in both dataframes
existing_keys = [col for col in key_columns if col in df1.columns and col in df2.columns]
print(f"\n3. Using key columns for duplicate detection: {existing_keys}")

# Add source identifier before merging (optional, for tracking)
df1['DATA_SOURCE'] = 'PMIS'
df2['DATA_SOURCE'] = 'PMIS_2024'

# Normalize DETAILED_PAV_TYPE column to numeric codes
print("\n4. Normalizing DETAILED_PAV_TYPE column...")
def normalize_pavement_type(value):
    if pd.isna(value):
        return value
    
    # If already numeric, keep it
    if isinstance(value, (int, float)):
        return int(value)
    
    # Convert to string
    value_str = str(value).strip()
    
    # If it's a text description in format "XX - DESCRIPTION", extract the numeric code
    if ' - ' in value_str:
        try:
            code = value_str.split(' - ')[0].strip()
            return int(code)
        except (ValueError, IndexError):
            pass
    
    # Try direct conversion to int
    try:
        return int(value)
    except (ValueError, TypeError):
        return value

# Apply normalization to both dataframes
if 'DETAILED_PAV_TYPE' in df1.columns:
    df1['DETAILED_PAV_TYPE'] = df1['DETAILED_PAV_TYPE'].apply(normalize_pavement_type)
if 'DETAILED_PAV_TYPE' in df2.columns:
    df2['DETAILED_PAV_TYPE'] = df2['DETAILED_PAV_TYPE'].apply(normalize_pavement_type)

print(f"   DETAILED_PAV_TYPE normalized to numeric codes (extracts codes from text descriptions)")

# Concatenate the dataframes
print("\n5. Concatenating dataframes...")
merged_df = pd.concat([df1, df2], ignore_index=True, sort=False)
print(f"   Combined total: {len(merged_df):,} rows")

# Remove exact duplicates based on key columns
print(f"\n6. Removing duplicate rows based on key columns...")
print(f"   Before deduplication: {len(merged_df):,} rows")
merged_df_dedup = merged_df.drop_duplicates(subset=existing_keys, keep='first')
print(f"   After deduplication: {len(merged_df_dedup):,} rows")
print(f"   Removed {len(merged_df) - len(merged_df_dedup):,} duplicate rows")

# Sort by key columns for better organization
print("\n7. Sorting data...")
sort_columns = ['EFF_YEAR', 'TX_SIGNED_HIGHWAY_RDBD_ID', 'TX_BEG_REF_MARKER_NBR']
sort_columns = [col for col in sort_columns if col in merged_df_dedup.columns]
merged_df_dedup = merged_df_dedup.sort_values(by=sort_columns)

# Save the merged file
print(f"\n8. Saving merged file to: {output_path}")
merged_df_dedup.to_csv(output_path, index=False)
file_size_mb = os.path.getsize(output_path) / (1024 * 1024)
print(f"   File saved successfully!")
print(f"   Size: {file_size_mb:.2f} MB")

# Summary statistics
print("\n" + "=" * 60)
print("MERGE SUMMARY")
print("=" * 60)
print(f"File 1 rows: {len(df1):,}")
print(f"File 2 rows: {len(df2):,}")
print(f"Total rows before deduplication: {len(merged_df):,}")
print(f"Final merged rows: {len(merged_df_dedup):,}")
print(f"Total columns: {len(merged_df_dedup.columns)}")
print(f"Output file: PMIS_merged.csv ({file_size_mb:.2f} MB)")
print("=" * 60)

# Show column comparison
print("\n9. Column Comparison:")
print(f"   Columns only in PMIS: {set(df1.columns) - set(df2.columns)}")
print(f"   Columns only in PMIS_2024: {set(df2.columns) - set(df1.columns)}")
print(f"   Common columns: {len(set(df1.columns) & set(df2.columns))}")

# Show DETAILED_PAV_TYPE distribution
print("\n10. DETAILED_PAV_TYPE Distribution:")
if 'DETAILED_PAV_TYPE' in merged_df_dedup.columns:
    pav_type_counts = merged_df_dedup['DETAILED_PAV_TYPE'].value_counts()
    for pav_type in sorted(pav_type_counts.index):
        count = pav_type_counts[pav_type]
        type_name = {1: 'CRCP', 2: 'JRCP', 3: 'JPCP'}.get(pav_type, f'Other/Unknown')
        print(f"   Type {pav_type} ({type_name}): {count:,} rows")

print("\n✓ Merge completed successfully!")
