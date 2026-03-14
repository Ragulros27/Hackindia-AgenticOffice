from crewai import Agent, Task, Crew, Process
from langchain_google_genai import ChatGoogleGenerativeAI
import os
import json

# Setup Gemini LLM for CrewAI
def get_llm():
    return ChatGoogleGenerativeAI(
        model="gemini-2.5-flash", 
        verbose=True, 
        temperature=0.1,
        google_api_key=os.environ.get("GEMINI_API_KEY")
    )

# Mock Budget Database (moved from Node.js)
BUDGET_DB = {
    'Acme Corp': {
        'authorized': True,
        'contractedItems': {
            'Cloud Hosting (Pro Plan)': {'maxPrice': 310.00, 'approved': True},
            'API Gateway Calls (500k)': {'maxPrice': 160.00, 'approved': True},
            'Premium Support': {'maxPrice': 100.00, 'approved': True},
            'Enterprise License': {'maxPrice': 999.00, 'approved': True},
        },
        'monthlyBudget': 2000.00,
        'spentThisMonth': 850.00,
    },
    'TechVendor Inc': {
        'authorized': True,
        'contractedItems': {
            'Software License': {'maxPrice': 500.00, 'approved': True},
            'Consulting Hours': {'maxPrice': 150.00, 'approved': True},
        },
        'monthlyBudget': 1500.00,
        'spentThisMonth': 200.00,
    },
}

# Default Fallback Text if PDF parsing fails/is omitted
FALLBACK_TEXT = """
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
"""

def run_invoice_crew(vendor: str = "", pdf_buffer: str = ""):
    llm = get_llm()
    
    # 1. Extractor Agent
    extractor = Agent(
        role='Senior Data Extraction Specialist',
        goal='Extract structured financial data precisely from raw invoice text.',
        backstory='You are an expert at parsing messy, unstructured text from invoices and converting it into clean, reliable JSON data.',
        allow_delegation=False,
        llm=llm
    )
    
    # 2. Auditor Agent
    auditor = Agent(
        role='Chief Financial Compliance Auditor',
        goal='Audit extracted invoice data against company budget rules and vendor contracts.',
        backstory='You are a meticulous auditor. You never miss an overcharge and always ensure that vendors are authorized and within monthly budgets.',
        allow_delegation=False,
        llm=llm
    )
    
    # 3. Executor Agent
    executor = Agent(
        role='Financial Operations Executioner',
        goal='Generate dynamic execution payloads including Slack notifications, email drafts, and accounting updates based on the audit decision.',
        backstory='You are the bridge between financial decisions and real-world actions. You communicate clearly to stakeholders whether an invoice is approved for payment or flagged for human review.',
        allow_delegation=False,
        llm=llm
    )
    
    # Define text to process (simplified PDF handling for this example script)
    text_to_process = FALLBACK_TEXT # In a full impl, we'd base64 decode and use pdfplumber/PyPDF2 here
    
    # Task 1: Extraction
    extract_task = Task(
        description=f'''
        Extract financial data from the following invoice text.
        
        INVOICE TEXT:
        {text_to_process}
        
        Return ONLY valid JSON matching this schema exactly:
        {{
          "vendor": "string name",
          "invoiceNumber": "string",
          "date": "YYYY-MM-DD",
          "dueDate": "YYYY-MM-DD",
          "items": [
            {{ "description": "string", "quantity": number, "unitPrice": number, "total": number }}
          ],
          "subtotal": number, "tax": number, "total": number, "currency": "USD"
        }}
        ''',
        expected_output="A JSON string representing the extracted invoice data.",
        agent=extractor
    )
    
    # Task 2: Auditing
    audit_task = Task(
        description=f'''
        Review the extracted INVOICE DATA from the previous task against the COMPANY BUDGET RULES.
        
        BUDGET DATABASE:
        {json.dumps(BUDGET_DB, indent=2)}
        
        Rules for approval:
        1. Vendor must exist in the database and be authorized.
        2. Every item on the invoice must match a contracted item for that vendor.
        3. The price of an invoice item must not exceed the contracted maxPrice.
        4. The total invoice amount must not exceed (monthlyBudget - spentThisMonth).
        
        Return ONLY valid JSON matching this schema exactly:
        {{
          "vendorAuthorized": boolean,
          "itemsVerified": [
             {{ "item": "string", "status": "verified|unrecognized|overpriced", "contracted": boolean, "actualPrice": number, "maxPrice": number }}
          ],
          "totalWithinBudget": boolean,
          "overallDecision": "approved|flagged|rejected",
          "issues": ["array of issue strings"],
          "summary": "string summarization of the decision"
        }}
        ''',
        expected_output="A JSON string representing the audit results and approval decision.",
        agent=auditor
    )
    
    # Task 3: Execution Output
    execute_task = Task(
        description='''
        Based on the INVOICE DATA and the AUDIT RESULT from the previous tasks, generate the final communication payloads.
        
        If the audit decision is 'approved', generate a payment confirmation payload.
        If the decision is 'flagged' or 'rejected', generate an escalation payload for human review.
        
        Return ONLY valid JSON matching this schema exactly:
        {
           "status": "payment_initiated|escalated",
           "requiresHitl": true|false,
           "paymentRef": "string (e.g. PAY-XXXX)",
           "vendor": "string",
           "amount": number,
           "currency": "USD",
           "method": "ACH Transfer",
           "scheduledDate": "YYYY-MM-DD",
           "slackPayload": {
              "channel": "string",
              "text": "short alert text",
              "blocks": [{ "type": "section", "text": { "type": "mrkdwn", "text": "detailed message" } }]
           },
           "emailDraft": { "to": "string", "subject": "string", "body": "string" },
           "accountingUpdate": { "ledgerEntry": "string", "account": "Accounts Payable", "debit": number, "description": "string" },
           "summary": "string"
        }
        ''',
        expected_output="A JSON string reflecting the final execution payload, formatted exactly to the schema.",
        agent=executor
    )
    
    # Assemble the Crew
    invoice_crew = Crew(
        agents=[extractor, auditor, executor],
        tasks=[extract_task, audit_task, execute_task],
        process=Process.sequential,
        verbose=True
    )
    
    # Execute the workflow
    result = invoice_crew.kickoff()
    
    # Because CrewAI agents sometimes wrap their final output in markdown ```json, we strip it out
    raw_result = str(result).strip()
    if raw_result.startswith("```json"):
        raw_result = raw_result.removeprefix("```json").strip()
    if raw_result.endswith("```"):
        raw_result = raw_result.removesuffix("```").strip()
        
    try:
        parsed_result = json.loads(raw_result.strip())
        return parsed_result
    except json.JSONDecodeError:
         # Fallback if the agent didn't return perfect JSON
         print(f"Failed to parse final JSON from Crew: {raw_result}")
         return {"error": "Failed to parse JSON output", "raw": raw_result}

def run_dynamic_crew(workflow_data: dict):
    llm = get_llm()
    
    # We will build arbitrary agents and tasks based on the names sent from the UI
    ui_steps = workflow_data.get('steps', [])
    ui_steps.sort(key=lambda x: x.get('order', 0))
    
    agents = []
    tasks = []
    
    for i, step in enumerate(ui_steps):
        agent_name = step.get('agentName', f"Agent {i}")
        
        # Determine roles based on common UI names (this can be expanded)
        role = f"Specialist in {agent_name}"
        goal = f"Successfully complete the requirements for {agent_name}"
        backstory = f"You are an expert {agent_name} responsible for executing a step in an automated workflow."
        
        # Create dynamic agent
        dynamic_agent = Agent(
            role=role,
            goal=goal,
            backstory=backstory,
            allow_delegation=False,
            llm=llm
        )
        agents.append(dynamic_agent)
        
        # Create dynamic task
        task_desc = f"Execute your primary function as {agent_name}."
        if i == 0:
            task_desc += f" Here is the initial data to process: {workflow_data.get('triggerData', {})}"
        else:
            task_desc += " Use the output from the previous task to inform your work."
            
        task_output = "A clear summary or JSON object of your completed work."
        if i == len(ui_steps) - 1:
            task_output = "A final JSON object representing the total execution summary of the entire workflow."
            
        dynamic_task = Task(
            description=task_desc,
            expected_output=task_output,
            agent=dynamic_agent
        )
        tasks.append(dynamic_task)
        
    if not agents:
        return {"error": "No agents defined in workflow."}
        
    dynamic_crew = Crew(
        agents=agents,
        tasks=tasks,
        process=Process.sequential,
        verbose=True
    )
    
    result = dynamic_crew.kickoff()
    raw_result = str(result).strip()
    
    if raw_result.startswith("```json"):
        raw_result = raw_result.removeprefix("```json").strip()
    if raw_result.endswith("```"):
        raw_result = raw_result.removesuffix("```").strip()
        
    try:
        return json.loads(raw_result)
    except json.JSONDecodeError:
        return {"raw_output": raw_result, "status": "completed_non_json"}
