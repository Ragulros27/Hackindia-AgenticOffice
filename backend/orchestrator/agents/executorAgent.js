const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

/**
 * Executor Agent — Processes approved invoices or escalates flagged ones using Gemini.
 * Generates dynamic Slack messages and email drafts based on context.
 */
async function run(input) {
  const startTime = Date.now();
  const auditResult = input.data || input;
  const invoice = input.invoice || {};
  const decision = auditResult.overallDecision || input.decision || 'flagged';
  
  const isApproved = decision === 'approved';

  try {
    const prompt = `
      You are an expert financial execution AI.
      Based on the following INVOICE and AUDIT RESULT, generate communication payloads.
      
      INVOICE:
      ${JSON.stringify(invoice, null, 2)}
      
      AUDIT RESULT:
      ${JSON.stringify(auditResult, null, 2)}
      
      DECISION: ${decision}
      
      If the decision is 'approved', generate a payment confirmation payload.
      If the decision is 'flagged' or 'rejected', generate an escalation payload for human review.

      IMPORTANT: Return ONLY a JSON object matching this schema exactly without any markdown syntax:
      {
         "status": "string (payment_initiated or escalated)",
         "requiresHitl": boolean (true for approved so humans can finalize payment, false for escalated since it's already going to a human channnel),
         "paymentRef": "string (only if approved, generate a fake one like PAY-XXXX)",
         "vendor": "string name",
         "amount": number,
         "currency": "USD",
         "method": "ACH Transfer",
         "scheduledDate": "YYYY-MM-DD (set 3 days in future if approved)",
         "slackPayload": {
            "channel": "string (e.g., #finance-review)",
            "text": "string short alert",
            "blocks": [
               { "type": "section", "text": { "type": "mrkdwn", "text": "string detailed markdown message summarizing issues or approval" } }
            ]
         },
         "emailDraft": {
            "to": "string email address",
            "subject": "string",
            "body": "string full email body formatting using \n for newlines"
         },
         "accountingUpdate": {
            "ledgerEntry": "string ID",
            "account": "Accounts Payable",
            "debit": number,
            "description": "string description"
         },
         "summary": "string reasoning and summary of actions taken"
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
    const generatedPayload = JSON.parse(outputText);

    // Reconstruct into the exact structure expected by the engine
    const finalData = {
      status: generatedPayload.status,
      paymentRef: generatedPayload.paymentRef,
      vendor: generatedPayload.vendor,
      amount: generatedPayload.amount,
      currency: generatedPayload.currency,
      method: generatedPayload.method,
      scheduledDate: generatedPayload.scheduledDate,
      emailDraft: generatedPayload.emailDraft,
      accountingUpdate: generatedPayload.accountingUpdate,
      slackPayload: generatedPayload.slackPayload,
      channel: generatedPayload.slackPayload?.channel || 'slack'
    };

    return {
      success: true,
      data: finalData,
      requiresHitl: generatedPayload.requiresHitl,
      hitlMessage: generatedPayload.summary,
      reasoning: generatedPayload.summary,
      executionTime: Date.now() - startTime,
    };

  } catch (err) {
    console.error("Gemini Executor Error:", err);
    // Fallback response for failed API calls
    return {
      success: false,
      data: { error: "Failed to generate execution payloads." },
      requiresHitl: true, // Force HITL if AI fails
      hitlMessage: `AI Generation Error: ${err.message}`,
      reasoning: `AI Generation Error: ${err.message}`,
      executionTime: Date.now() - startTime,
    };
  }
}

module.exports = { run };
