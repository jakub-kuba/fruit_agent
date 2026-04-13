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
    const fruitName = fruit as string;
    const priceData = await getLatestPrice(fruitName); // added await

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
    const csvContent = await getAnalyticsReport( // added await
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

// Tool: Convert fruit price to target currency
server.registerTool(
  "convert_price",
  {
    description: "Converts a fruit price from PLN to a specified currency using live NBP exchange rates. Always use this tool when the user asks for a price in a currency other than PLN.",
    inputSchema: {
      fruit: z.string().describe("The name of the fruit (e.g., Apple, Banana)"),
      targetCurrency: z.string().describe("Target currency code (e.g. JPY, EUR, USD)")
    }
  },
  async ({ fruit, targetCurrency }) => {
    const fruitName = fruit as string;
    const currency = targetCurrency as string;

    // 1. Get latest price in PLN
    const priceData = await getLatestPrice(fruitName);
    if (!priceData) {
      return {
        content: [{ type: "text", text: `No data found for fruit: "${fruitName}".` }],
        isError: true
      };
    }

    // 2. Get currency rates
    try {
      const rates = await getCurrencyRates();
      const rate = rates.find(r => r.code.toLowerCase() === currency.toLowerCase());

      if (!rate) {
        return {
          content: [{ type: "text", text: `Currency "${currency}" not found in NBP rates.` }],
          isError: true
        };
      }

      // 3. Calculate precise conversion
      const convertedPrice = Math.round((priceData.price / rate.mid) * 100) / 100;

      return {
        content: [{
          type: "text",
          text: `The price of ${priceData.name} is ${priceData.price} PLN (Date: ${priceData.date}), which equals ${convertedPrice} ${currency.toUpperCase()}.`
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