import pako from 'pako';

/**
 * Loads a gzip-compressed CSV file from a URL, decompresses it,
 * parses the CSV, and returns an array of objects with properties.
 * Each row becomes an object with column headers as keys.
 */
export async function loadCompressedCSV(url: string): Promise<{ properties: Record<string, any> }[]> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to fetch compressed CSV: ${response.statusText}`);
    }

    const compressedBuffer = await response.arrayBuffer();
    const decompressed = pako.ungzip(new Uint8Array(compressedBuffer), { to: 'string' });

    // Parse CSV
    const lines = decompressed.split('\n').filter(line => line.trim() !== '');
    if (lines.length === 0) {
        return [];
    }

    // Parse header row
    const headers = parseCSVLine(lines[0]);

    // Parse data rows
    const features: { properties: Record<string, any> }[] = [];
    for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        const properties: Record<string, any> = {};
        for (let j = 0; j < headers.length; j++) {
            properties[headers[j]] = values[j] ?? '';
        }
        features.push({ properties });
    }

    return features;
}

/**
 * Parse a single CSV line, handling quoted fields.
 */
function parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];

        if (inQuotes) {
            if (char === '"') {
                // Check for escaped quote
                if (i + 1 < line.length && line[i + 1] === '"') {
                    current += '"';
                    i++; // Skip next quote
                } else {
                    inQuotes = false;
                }
            } else {
                current += char;
            }
        } else {
            if (char === '"') {
                inQuotes = true;
            } else if (char === ',') {
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }
    }

    result.push(current.trim());
    return result;
}
