const pdf = require('pdf-parse');
const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

/**
 * Extractor Agent — Parses PDF invoice and extracts structured data using Gemini.
 * Falls back to mock data if no PDF or text is provided.
 */
async function run(input) {
  const startTime = Date.now();

  let textToProcess = '';
  let pageCount = 1;

  // Process real PDF if provided
  if (input.pdfBuffer) {
    try {
      const data = await pdf(Buffer.from(input.pdfBuffer, 'base64'));
      textToProcess = data.text;
      pageCount = data.numpages;
    } catch (err) {
      return {
        success: false,
        data: null,
        reasoning: `PDF parsing failed: ${err.message}.`,
        executionTime: Date.now() - startTime,
      };
    }
  }

  // Use fallback text if no PDF provided but text was intended
  if (!textToProcess) {
    textToProcess = `
      Acme Corp
      Invoice Number: INV-2026-0042
      Date: 2026-03-10
      Due Date: 2026-04-10
      1x Cloud Hosting (Pro Plan) - $299.00
      1x API Gateway Calls (500k) - $149.00
      1x Premium Support - $99.00
      Subtotal: 547.00
      Tax: 49.23
      Total: $596.23
    `;
  }

  try {
    const prompt = `
      You are an expert financial data extraction system.
      Extract information from the provided invoice text.
      Return ONLY a JSON object matching this schema exactly without any markdown syntax:
      {
        "vendor": "string name of the vendor",
        "invoiceNumber": "string",
        "date": "YYYY-MM-DD",
        "dueDate": "YYYY-MM-DD",
        "items": [
          {
            "description": "string",
            "quantity": number,
            "unitPrice": number,
            "total": number
          }
        ],
        "subtotal": number,
        "tax": number,
        "total": number,
        "currency": "USD"
      }

      Invoice Text:
      ${textToProcess}
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const outputText = response.text;
    const extractedData = JSON.parse(outputText);

    return {
      success: true,
      data: extractedData,
      reasoning: `Extracted ${extractedData.items?.length || 0} line items from text using Gemini 2.5 Flash (${pageCount} pages). Total: $${extractedData.total}`,
      executionTime: Date.now() - startTime,
    };
  } catch (err) {
    console.error("Gemini Extraction Error:", err);
    return {
      success: false,
      data: null,
      reasoning: `LLM extraction failed: ${err.message}.`,
      executionTime: Date.now() - startTime,
    };
  }
}

module.exports = { run };
