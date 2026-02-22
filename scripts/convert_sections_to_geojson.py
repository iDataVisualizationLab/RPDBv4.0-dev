#!/usr/bin/env python3
"""
Convert spreadsheets (CSV/XLSX) under `public/files` into JSON and GeoJSON
and copy non-sheet files into `public/forensic-analysis` preserving relative paths.

This is an adapted version of the script you provided that uses repository-local
paths so it can run inside this workspace without modifying other code.
"""
import os
import pandas as pd
import json
import geopandas as gpd
import shutil


def update_picture_dates_json(source_root, normpath, target_root):
    base_url = "https://raw.githubusercontent.com/iDataVisualizationLab/rpdb-data/main/"
    for dirpath, _, _ in os.walk(source_root):
        if dirpath.endswith(os.path.join("survey_data", "pictures")):
            picture_entries = []
            for subfolder in os.listdir(dirpath):
                subfolder_path = os.path.join(dirpath, subfolder)
                if os.path.isdir(subfolder_path):
                    for file in os.listdir(subfolder_path):
                        file_path = os.path.join(subfolder_path, file)
                        if os.path.isfile(file_path):
                            relative_path = os.path.relpath(file_path, normpath).replace("\\", "/")
                            full_url = base_url + relative_path
                            picture_entries.append({
                                "No.": len(picture_entries) + 1,
                                "Date": subfolder,
                                "Path": full_url
                            })

            relative_output_dir = os.path.relpath(dirpath, source_root)
            output_dir = os.path.join(target_root, relative_output_dir)
            os.makedirs(output_dir, exist_ok=True)
            json_path = os.path.join(output_dir, "picture_dates.json")
            with open(json_path, "w", encoding="utf-8") as f:
                json.dump(picture_entries, f, indent=2)


def convert_excels_to_json_and_geojson(root_dir, target_root):
    for dirpath, _, filenames in os.walk(root_dir):
        for file in filenames:
            file_path = os.path.join(dirpath, file)
            rel = os.path.relpath(dirpath, root_dir)
            tgt_dir = os.path.join(target_root, rel)
            os.makedirs(tgt_dir, exist_ok=True)

            # copy non-spreadsheet files (images, docs) into target
            if not file.lower().endswith((".xlsx", ".csv")):
                if "reports/Images" in file_path.replace("\\", "/"):
                    dst = os.path.join(tgt_dir, file)
                    shutil.copy2(file_path, dst)
                continue

            base = os.path.splitext(file)[0]
            json_out = os.path.join(tgt_dir, f"{base}.json")
            geo_out = os.path.join(tgt_dir, f"{base}.geojson")

            try:
                if file.lower().endswith(".xlsx"):
                    sheets = pd.read_excel(file_path, sheet_name=None, engine="openpyxl")
                else:
                    df = pd.read_csv(file_path)
                    sheets = {base: df}

                # normalize sheet names
                sheets = {name.strip(): df for name, df in sheets.items()}

                # choose whether this file contains multiple sheets we want
                wants = {"Deflection", "LTE"}
                if wants.issubset(sheets):
                    to_proc = {s: sheets[s] for s in wants}
                    multi = True
                else:
                    name, df = next(iter(sheets.items()))
                    to_proc = {name: df}
                    multi = False

                surveys = {}
                for name, df in to_proc.items():
                    df.columns = df.columns.str.strip()
                    df.fillna("", inplace=True)
                    if 'Construction Date' in df.columns:
                        df['Construction Date'] = df['Construction Date'].astype(str)
                    from datetime import datetime

                    def stringify_datetimes(record):
                        return {k: (v.isoformat() if isinstance(v, datetime) else v) for k, v in record.items()}

                    records = df.to_dict(orient="records")
                    records = [stringify_datetimes(row) for row in records]
                    surveys[name] = records

                    if multi:
                        csv_filename = f"{base}_{name}.csv"
                    else:
                        csv_filename = f"{base}.csv"
                    csv_p = os.path.join(tgt_dir, csv_filename)
                    df.to_csv(csv_p, index=False)

                payload = surveys if multi else surveys[next(iter(surveys))]
                with open(json_out, "w", encoding="utf-8") as f:
                    json.dump(payload, f, indent=2)

                # GEOJSON creation
                # prefer x/y, then Latitude/Longitude, then GPS (Start)
                geojson_created = False
                # reuse 'df' from last processed sheet
                if 'df' in locals() and all(col in df.columns for col in ['x', 'y']):
                    df = df.dropna(subset=['x', 'y'])
                    gdf = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.x, df.y), crs="EPSG:4326")
                    gdf.to_file(geo_out, driver='GeoJSON')
                    geojson_created = True
                elif 'df' in locals() and all(col in df.columns for col in ['Latitude', 'Longitude']):
                    df = df.dropna(subset=['Longitude', 'Latitude'])
                    gdf = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.Longitude, df.Latitude), crs="EPSG:4326")
                    gdf.to_file(geo_out, driver='GeoJSON')
                    geojson_created = True
                elif 'df' in locals() and 'GPS (Start)' in df.columns:
                    # split "lat, lon" string into two columns and support DMS (e.g. 29°36'17.55" N)
                    import re

                    def parse_dms_or_decimal(s: str):
                        if s is None:
                            return None
                        s = str(s).strip()
                        # try decimal first
                        try:
                            return float(s)
                        except Exception:
                            pass

                        # normalize unicode degree/min/sec
                        s = s.replace("°", "°").replace("’", "'").replace("“", '"')

                        # regex to capture DMS and optional direction
                        m = re.search(r"(?P<deg>\d+)[°\s]+(?P<min>\d+)[\'\s]+(?P<sec>[\d\.]+)\"?\s*(?P<dir>[NSEW])?", s, re.IGNORECASE)
                        if m:
                            deg = float(m.group('deg'))
                            minute = float(m.group('min'))
                            sec = float(m.group('sec'))
                            direction = (m.group('dir') or "").upper()
                            val = deg + minute / 60.0 + sec / 3600.0
                            if direction in ('S', 'W'):
                                val = -abs(val)
                            return val

                        # fallback: try to detect value with trailing N/S/E/W
                        m2 = re.search(r"(?P<num>[\d\.]+)\s*°?\s*(?P<dir>[NSEW])", s, re.IGNORECASE)
                        if m2:
                            val = float(m2.group('num'))
                            if m2.group('dir').upper() in ('S', 'W'):
                                val = -abs(val)
                            return val

                        return None

                    lat_list = []
                    lon_list = []
                    for val in df['GPS (Start)'].astype(str).fillna(""):
                        parts = [p.strip() for p in re.split('[,;]', val) if p.strip()]
                        lat = lon = None
                        if len(parts) >= 2:
                            lat = parse_dms_or_decimal(parts[0])
                            lon = parse_dms_or_decimal(parts[1])
                        else:
                            # try to extract lat and lon by finding N/S and E/W groups
                            lat_match = re.search(r"([\d°\'\"\.\s]+[NS])", val, re.IGNORECASE)
                            lon_match = re.search(r"([\d°\'\"\.\s]+[EW])", val, re.IGNORECASE)
                            if lat_match and lon_match:
                                lat = parse_dms_or_decimal(lat_match.group(1))
                                lon = parse_dms_or_decimal(lon_match.group(1))
                            else:
                                # as last resort, try splitting on whitespace and take first two numbers
                                tokens = [t for t in re.split('\s+', val) if t]
                                if len(tokens) >= 2:
                                    lat = parse_dms_or_decimal(tokens[0])
                                    lon = parse_dms_or_decimal(tokens[1])

                        lat_list.append(lat)
                        lon_list.append(lon)

                    df['start_lat'] = lat_list
                    df['start_lon'] = lon_list
                    df = df.dropna(subset=['start_lat', 'start_lon'])
                    df['start_lat'] = df['start_lat'].astype(float)
                    df['start_lon'] = df['start_lon'].astype(float)
                    gdf = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.start_lon, df.start_lat), crs="EPSG:4326")
                    gdf.to_file(geo_out, driver='GeoJSON')
                    geojson_created = True

            except Exception as e:
                print(f"❌ Failed: {file_path}: {e}")


if __name__ == "__main__":
    # Use repository-local paths so this script runs here
    source_root = os.path.abspath("public/files")
    target_root = os.path.abspath("public/forensic-analysis")
    normpath = source_root

    print(f"Source: {source_root}\nTarget: {target_root}")
    convert_excels_to_json_and_geojson(source_root, target_root)
    update_picture_dates_json(source_root, normpath, target_root)
    print("All JSON files created successfully!")
