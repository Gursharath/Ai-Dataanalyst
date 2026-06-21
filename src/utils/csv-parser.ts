import { Dataset, DatasetColumn } from "@/data/sample-datasets";

export function parseCSV(text: string, filename: string): Omit<Dataset, 'id'> {
  const lines: string[][] = [];
  let row: string[] = [];
  let inQuotes = false;
  let currentVal = '';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentVal += '"';
        i++; // Skip double escape
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(currentVal.trim());
      currentVal = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      row.push(currentVal.trim());
      lines.push(row);
      row = [];
      currentVal = '';
    } else {
      currentVal += char;
    }
  }
  
  if (currentVal || row.length > 0) {
    row.push(currentVal.trim());
    lines.push(row);
  }

  // Filter out empty rows
  const parsedRows = lines.filter(r => r.length > 0 && r.some(cell => cell !== ''));

  if (parsedRows.length === 0) {
    throw new Error('CSV is empty or invalid.');
  }

  const headers = parsedRows[0].map(h => h.replace(/^"|"$/g, '').trim()); // Clean quote wrappers
  const dataRows = parsedRows.slice(1);

  // Map to objects
  const data = dataRows.map(rowVals => {
    const obj: Record<string, any> = {};
    headers.forEach((header, idx) => {
      let val: any = rowVals[idx];
      if (val === undefined || val === '') {
        val = null;
      } else {
        // Remove enclosing quotes
        val = val.replace(/^"|"$/g, '').trim();
        // Try parsing number
        const num = Number(val);
        if (val !== '' && !isNaN(num)) {
          val = num;
        }
      }
      obj[header] = val;
    });
    return obj;
  });

  // Schema detection
  const columns: DatasetColumn[] = headers.map(header => {
    const nonNullVals = data.map(r => r[header]).filter(v => v !== null && v !== undefined);
    if (nonNullVals.length === 0) {
      return { name: header, type: 'string', description: `Text column: ${header}` };
    }

    const allNumeric = nonNullVals.every(v => typeof v === 'number');
    if (allNumeric) {
      return { name: header, type: 'numeric', description: `Numeric: ${header}` };
    }

    // Basic Date regex checks
    const dateRegex = /^\d{4}[-/]\d{2}[-/]\d{2}(T\d{2}:\d{2}:\d{2})?$/; // YYYY-MM-DD
    const dateRegexSlash = /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/; // MM/DD/YYYY
    const allDates = nonNullVals.every(v => typeof v === 'string' && (dateRegex.test(v) || dateRegexSlash.test(v)));
    if (allDates) {
      return { name: header, type: 'date', description: `Date: ${header}` };
    }

    // Categorical checks
    const uniqueVals = new Set(nonNullVals);
    if (uniqueVals.size < 15 && uniqueVals.size / nonNullVals.length < 0.45) {
      return { name: header, type: 'categorical', description: `Category: ${header}` };
    }

    return { name: header, type: 'string', description: `Text: ${header}` };
  });

  const name = filename.replace(/\.[^/.]+$/, "");

  return {
    name: name,
    description: `Custom CSV database containing ${data.length} records.`,
    category: 'Uploaded Data',
    columns: columns,
    data: data,
    versionHistory: [
      { version: 'v1.0', date: new Date().toISOString().split('T')[0], description: 'Original CSV file import.' }
    ]
  };
}
