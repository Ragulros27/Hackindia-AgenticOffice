const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

/**
 * Auditor Agent — Verifies extracted invoice using Gemini
 * Compares line items, total amounts, and vendor authorization against BUDGET_DB.
 */

// Mock budget database (simulating a Google Sheet / company database)
const BUDGET_DB = {
  'Acme Corp': {
    authorized: true,
    contractedItems: {
      'Cloud Hosting (Pro Plan)': { maxPrice: 310.00, approved: true },
      'API Gateway Calls (500k)': { maxPrice: 160.00, approved: true },
      'Premium Support': { maxPrice: 100.00, approved: true },
      'Enterprise License': { maxPrice: 999.00, approved: true },
    },
    monthlyBudget: 2000.00,
    spentThisMonth: 850.00,
  },
  'TechVendor Inc': {
    authorized: true,
    contractedItems: {
      'Software License': { maxPrice: 500.00, approved: true },
      'Consulting Hours': { maxPrice: 150.00, approved: true },
    },
    monthlyBudget: 1500.00,
    spentThisMonth: 200.00,
  },
};

async function run(input) {
  const startTime = Date.now();
  const invoice = input.data || input;
  const vendor = invoice.vendor || 'Unknown';
  const budgetEntry = BUDGET_DB[vendor] || null;

  try {
     const prompt = `
       You are an expert financial auditor AI.
       Review the following extracted INVOICE against the provided COMPANY BUDGET RULES.
       
       INVOICE TO AUDIT:
       ${JSON.stringify(invoice, null, 2)}
       
       COMPANY BUDGET RULES FOR VENDOR "${vendor}":
       ${JSON.stringify(budgetEntry, null, 2) || "Vendor NOT FOUND in authorized budget."}
       
       Rules for approval:
       1. Vendor must be authorized.
       2. Every item on the invoice must match a contracted item.
       3. The price of an invoice item must not exceed the contracted maxPrice.
       4. The total invoice amount must not exceed the remaining monthly budget (monthlyBudget - spentThisMonth).

       IMPORTANT: Return ONLY a JSON object matching this schema exactly without any markdown syntax:
       {
         "vendorAuthorized": boolean,
         "itemsVerified": [
            { "item": "string", "status": "string (verified, unrecognized, or overpriced)", "contracted": boolean, "actualPrice": number, "maxPrice": number }
         ],
         "totalWithinBudget": boolean,
         "overallDecision": "string (approved, flagged, or rejected)",
         "issues": ["array of issue strings"],
         "summary": "string summarization of the decision and core reasoning"
       }
     `;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json'
        }
      });

      const outputText = response.text;
      const auditResults = JSON.parse(outputText);

      return {
        success: true,
        data: auditResults,
        decision: auditResults.overallDecision,
        reasoning: auditResults.summary,
        executionTime: Date.now() - startTime,
      };

  } catch (err) {
      console.error("Gemini Auditor Error:", err);
      // Fallback response for failed API calls
      return {
        success: false,
        data: {
          vendorAuthorized: false,
          itemsVerified: [],
          totalWithinBudget: false,
          overallDecision: 'flagged',
          issues: ['AI verification failed.'],
          summary: `ERROR evaluating invoice: ${err.message}`
        },
        decision: 'flagged',
        reasoning: `AI verification failed: ${err.message}`,
        executionTime: Date.now() - startTime,
      };
  }
}

module.exports = { run };
