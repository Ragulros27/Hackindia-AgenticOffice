import os
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv
from agents import run_invoice_crew

load_dotenv()

app = FastAPI(title="AgenticOffice CrewAI Service")

from typing import List, Optional

class WorkflowTriggerData(BaseModel):
    vendor: str = ""
    pdfBuffer: str = "" # Base64 encoded PDF

class CustomStep(BaseModel):
    agentName: str
    order: int
    requiresHitl: bool
    description: Optional[str] = None

class DynamicWorkflowData(BaseModel):
    workflowName: str
    steps: List[CustomStep]
    triggerData: dict

@app.post("/api/crew/run")
async def run_crew_workflow(data: WorkflowTriggerData):
    """
    Executes the entire invoice processing pipeline using CrewAI.
    """
    try:
        if not os.environ.get("GEMINI_API_KEY"):
            raise HTTPException(status_code=500, detail="GEMINI_API_KEY environment variable not set.")
            
        result = run_invoice_crew(vendor=data.vendor, pdf_buffer=data.pdfBuffer)
        return {"status": "success", "result": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/crew/run-dynamic")
async def run_dynamic_workflow(data: DynamicWorkflowData):
    """
    Executes a dynamic custom workflow based on UI graph.
    """
    try:
        from agents import run_dynamic_crew
        if not os.environ.get("GEMINI_API_KEY"):
            raise HTTPException(status_code=500, detail="GEMINI_API_KEY environment variable not set.")
            
        result = run_dynamic_crew(data.dict())
        return {"status": "success", "result": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
