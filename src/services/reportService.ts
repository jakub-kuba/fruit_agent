import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Saves the generated CSV content to a physical file in the /reports directory.
 * @param csvContent The string content of the CSV report.
 * @returns The absolute path to the saved file.
 */
export function saveReport(csvContent: string): string {
  // 1. Define reports directory (root/reports)
  const reportsDir = path.join(__dirname, "../../reports");

  // 2. Create the directory if it doesn't exist
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  // 3. Generate a unique filename using timestamp
  // Format: report_2026-04-11_13-30.csv
  const timestamp = new Date().toISOString()
    .replace(/T/, '_')
    .replace(/\..+/, '')
    .replace(/:/g, '-');
    
  const fileName = `report_${timestamp}.csv`;
  const filePath = path.join(reportsDir, fileName);

  // 4. Write content to file
  try {
    fs.writeFileSync(filePath, csvContent, "utf-8");
    return filePath;
  } catch (error) {
    console.error("Failed to save report to file:", error);
    throw new Error("Could not save report file.");
  }
}