import axios from "axios";
import { CurrencyRate } from "../types.js";

/**
 * Fetches current exchange rate table (Table A) from NBP API.
 */
export async function getCurrencyRates(): Promise<CurrencyRate[]> {
  try {
    const response = await axios.get(
      "https://api.nbp.pl/api/exchangerates/tables/A/?format=json"
    );

    if (!response.data || !response.data[0] || !response.data[0].rates) {
      throw new Error("Invalid response structure from NBP API");
    }

    return response.data[0].rates;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error("NBP API Error:", error.message);
    } else {
      console.error("Unexpected Error:", error);
    }
    throw new Error("Could not fetch exchange rates");
  }
}