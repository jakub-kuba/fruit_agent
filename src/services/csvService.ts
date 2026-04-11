import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { FruitPrice } from "../types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Matches your Explorer: /data/fruit.csv (going up from /dist/services/)
const DATA_PATH = path.join(__dirname, "../../data/fruit.csv");

/**
 * Searches for the latest price for a given fruit in the CSV file.
 * Path: root/data/fruit.csv
 */
export function getLatestPrice(fruitName: string): FruitPrice | undefined {
  try {
    if (!fs.existsSync(DATA_PATH)) {
      console.error("CSV file not found at:", DATA_PATH);
      return undefined;
    }

    const data = fs.readFileSync(DATA_PATH, "utf-8");
    const lines = data.split("\n").filter(line => line.trim() !== "");
    if (lines.length < 2) return undefined;

    // 1. Read headers and find the fruit column index
    const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
    const fruitIndex = headers.indexOf(fruitName.toLowerCase().trim());

    if (fruitIndex === -1) {
      console.error(`Fruit "${fruitName}" not found in CSV headers.`);
      return undefined;
    }

    // 2. Search from the end - return first non-empty price
    for (let i = lines.length - 1; i >= 1; i--) {
      const parts = lines[i].split(",");
      const price = parts[fruitIndex]?.trim();

      if (price && price !== "") {
        return {
          name: fruitName,
          price: parseFloat(price),
          date: parts[0].trim()
        };
      }
    }

    return undefined;
  } catch (error) {
    console.error("Error reading CSV database:", error);
    return undefined;
  }
}

/**
 * Generates an analytical report based on the tabular CSV structure.
 * Structure: Date, Apple, Banana, Orange...
 */
export function getAnalyticsReport(
  targetFruits: string[], 
  aggregation: "monthly" | "yearly", 
  startYear?: number, 
  endYear?: number
): string {
  try {
    if (!fs.existsSync(DATA_PATH)) return "Error: Data file not found.";

    const data = fs.readFileSync(DATA_PATH, "utf-8");
    const lines = data.split("\n").filter(line => line.trim() !== "");
    if (lines.length < 2) return "Error: Not enough data in CSV.";

    // 1. Map headers (dynamic column detection)
    const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
    const fruitIndices = targetFruits.map(fruit => ({
      name: fruit,
      index: headers.indexOf(fruit.toLowerCase())
    })).filter(f => f.index !== -1);

    if (fruitIndices.length === 0) return "Error: Requested fruits not found in CSV columns.";

    // 2. Aggregate data into buckets
    const storage: Record<string, Record<string, { sum: number; count: number }>> = {};

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(",");
      const dateStr = parts[0]?.trim(); // Format YYYY-MM-DD
      if (!dateStr) continue;

      const currentYear = parseInt(dateStr.substring(0, 4));
      
      // Date filtering (if parameters are provided)
      if (startYear && currentYear < startYear) continue;
      if (endYear && currentYear > endYear) continue;

      // Grouping key: "YYYY-MM" for monthly, "YYYY" for yearly
      const bucket = aggregation === "monthly" ? dateStr.substring(0, 7) : dateStr.substring(0, 4);

      if (!storage[bucket]) storage[bucket] = {};

      fruitIndices.forEach(f => {
        const price = parseFloat(parts[f.index]);
        if (!isNaN(price)) {
          if (!storage[bucket][f.name]) storage[bucket][f.name] = { sum: 0, count: 0 };
          storage[bucket][f.name].sum += price;
          storage[bucket][f.name].count++;
        }
      });
    }

    // 3. Build the resulting CSV string
    const sortedBuckets = Object.keys(storage).sort();
    if (sortedBuckets.length === 0) return "No data found for the given criteria.";

    const resultHeaders = ["Period", ...fruitIndices.map(f => `${f.name} (Avg)`)];
    let output = resultHeaders.join(",") + "\n";

    sortedBuckets.forEach(bucket => {
      const row = [bucket];
      fruitIndices.forEach(f => {
        const stats = storage[bucket][f.name];
        const avg = stats ? (stats.sum / stats.count).toFixed(2) : "N/A";
        row.push(avg);
      });
      output += row.join(",") + "\n";
    });

    return output;
  } catch (error) {
    console.error("Analytics engine error:", error);
    return "Error: Failed to process the CSV analytics.";
  }
}