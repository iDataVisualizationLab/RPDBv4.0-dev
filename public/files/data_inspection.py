import pandas as pd

# load CSV
df = pd.read_csv("Concrete_distresses.csv")

# count unique highways
unique_highways = df["TX_SIGNED_HIGHWAY_RDBD_ID"].nunique()
print(f"Unique highways: {unique_highways}")

# list the unique highway IDs
print("\nHighway IDs:")
print(df["TX_SIGNED_HIGHWAY_RDBD_ID"].unique())

# optional: frequency of each highway
print("\nHighway counts:")
print(df["TX_SIGNED_HIGHWAY_RDBD_ID"].value_counts())
