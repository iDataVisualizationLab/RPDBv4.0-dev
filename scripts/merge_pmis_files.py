import pandas as pd
import os

# File paths
file1 = r"c:\Users\amaur\RPDBv3\RPDBv3.7\public\files\PMIS.csv"
file2 = r"c:\Users\amaur\RPDBv3\RPDBv3.7\public\files\PMIS_2024_.csv"
output_file = r"c:\Users\amaur\RPDBv3\RPDBv3.7\public\files\PMIS_merged.csv"

print("Reading PMIS.csv...")
df1 = pd.read_csv(file1, low_memory=False)
print(f"PMIS.csv: {len(df1)} rows, {len(df1.columns)} columns")
print(f"Columns: {list(df1.columns)}")

print("\nReading PMIS_2024_.csv...")
df2 = pd.read_csv(file2, low_memory=False)
print(f"PMIS_2024_.csv: {len(df2)} rows, {len(df2.columns)} columns")
print(f"Columns: {list(df2.columns)}")

# Get all unique columns from both dataframes
all_columns = list(df1.columns) + [col for col in df2.columns if col not in df1.columns]
print(f"\nTotal unique columns: {len(all_columns)}")
print(f"New columns from PMIS_2024_: {[col for col in df2.columns if col not in df1.columns]}")
print(f"Columns only in PMIS.csv: {[col for col in df1.columns if col not in df2.columns]}")

# Reindex both dataframes to have all columns
df1_reindexed = df1.reindex(columns=all_columns)
df2_reindexed = df2.reindex(columns=all_columns)

print("\nMerging dataframes...")
# Concatenate the dataframes
merged_df = pd.concat([df1_reindexed, df2_reindexed], ignore_index=True)

print(f"\nMerged dataframe: {len(merged_df)} rows, {len(merged_df.columns)} columns")
print(f"Expected rows: {len(df1) + len(df2)}")
print(f"Match: {'✓' if len(merged_df) == len(df1) + len(df2) else '✗'}")

# Save the merged file
print(f"\nSaving merged file to: {output_file}")
merged_df.to_csv(output_file, index=False)
print("Merge complete!")

# Display summary statistics
print("\n" + "="*50)
print("MERGE SUMMARY")
print("="*50)
print(f"Original PMIS.csv:        {len(df1):,} rows")
print(f"Original PMIS_2024_.csv:  {len(df2):,} rows")
print(f"Merged PMIS_merged.csv:   {len(merged_df):,} rows")
print(f"Total columns:            {len(all_columns)}")
print("="*50)
