import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { getLatestPrice, getAnalyticsReport } from "./services/csvService.js";
import { getCurrencyRates } from "./services/currencyService.js";
import { saveReport } from "./services/reportService.js";

/**
 * Fruit Agent MCP Server
 * Final version adjusted to your specific SDK build (using inputSchema).
 */

const server = new McpServer({
  name: "fruit-agent-mcp",
  version: "1.0.0",
});

// 2. REGISTER RESOURCES
server.registerResource(
  "system-info",
  "fruit-info://schema",
  { description: "System and Database Schema Information" },
  async (uri) => ({
    contents: [{
      uri: uri.href,
      text: "Fruit Price System v1.0. Base currency: PLN. Data sources: Local CSV and NBP API."
    }]
  })
);

/**
 * 3. REGISTER TOOLS
 * Using 'inputSchema' as required by your TypeScript types.
 */

// Tool: Get Latest Price from CSV
server.registerTool(
  "get_latest_price",
  {
    description: "Fetches the most recent price for a specific fruit in PLN",
    inputSchema: {
      fruit: z.string().describe("The name of the fruit (e.g., Apple, Banana)")
    }
  },
  async ({ fruit }) => {
    // Casting to string to satisfy TS since inputSchema can be complex
    const fruitName = fruit as string;
    const priceData = getLatestPrice(fruitName);

    if (!priceData) {
      return {
        content: [{ type: "text", text: `No data found for fruit: "${fruitName}".` }],
        isError: true
      };
    }

    return {
      content: [{ 
        type: "text", 
        text: `The latest price for ${priceData.name} is ${priceData.price} PLN (Date: ${priceData.date}).` 
      }]
    };
  }
);

// Tool: Get Live Currency Rates from NBP
server.registerTool(
  "get_currency_rates",
  {
    description: "Fetches live currency exchange rates from NBP API for PLN conversion",
    inputSchema: {} // Empty schema for no parameters
  },
  async () => {
    try {
      const rates = await getCurrencyRates();
      return {
        content: [{ 
          type: "text", 
          text: JSON.stringify(rates, null, 2) 
        }]
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: "Error: Unable to fetch currency rates from NBP." }],
        isError: true
      };
    }
  }
);

// Tool: Generate Analytics and Save Report
server.registerTool(
  "get_analytics_report",
  {
    description: "Generates a monthly or yearly price average report for specific fruits and saves it to a file.",
    inputSchema: {
      fruits: z.array(z.string()).describe("List of fruit names to analyze (e.g. ['Apple', 'Banana'])"),
      aggregation: z.enum(["monthly", "yearly"]).describe("Level of data grouping"),
      startYear: z.number().optional().describe("Start year for analysis"),
      endYear: z.number().optional().describe("End year for analysis")
    }
  },
  async ({ fruits, aggregation, startYear, endYear }) => {
    // 1. Generate the CSV content using our new service
    const csvContent = getAnalyticsReport(
      fruits as string[], 
      aggregation as "monthly" | "yearly", 
      startYear as number | undefined, 
      endYear as number | undefined
    );

    if (csvContent.startsWith("Error") || csvContent.startsWith("No data")) {
      return {
        content: [{ type: "text", text: csvContent }],
        isError: true
      };
    }

    // 2. Save the generated CSV to a file
    try {
      const filePath = saveReport(csvContent);
      return {
        content: [{ 
          type: "text", 
          text: `Analysis complete.\n\nReport Content:\n${csvContent}\n\nReport saved to: ${filePath}` 
        }]
      };
    } catch (error) {
      return {
        content: [{ 
          type: "text", 
          text: `Analysis generated but failed to save file. Content:\n${csvContent}` 
        }],
        isError: true
      };
    }
  }
);

/**
 * 4. SERVER EXECUTION
 */
async function main() {
  const transport = new StdioServerTransport();
  
  try {
    await server.connect(transport);
    console.error("Fruit Agent MCP Server is now running on stdio.");
  } catch (error) {
    console.error("Failed to start MCP server:", error);
    process.exit(1);
  }
}

process.on("SIGINT", async () => {
  process.exit(0);
});

main().catch((error) => {
  console.error("Fatal error during startup:", error);
  process.exit(1);
});