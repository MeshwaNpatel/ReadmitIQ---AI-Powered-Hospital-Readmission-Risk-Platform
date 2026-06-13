from fastapi import APIRouter, HTTPException
from models.schemas import ExplainRequest, ExplainResponse
from services.llm_service import get_explanation

router = APIRouter(prefix="/explain", tags=["explain"])


@router.post("", response_model=ExplainResponse)
async def explain(request: ExplainRequest):
    try:
        text = await get_explanation(
            risk_score=request.risk_score,
            shap_values=request.shap_values,
            age=request.age,
            num_emergency_visits=request.num_emergency_visits,
            num_chronic_conditions=request.num_chronic_conditions
        )
        return ExplainResponse(explanation=text)
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"LLM service unavailable: {str(e)}")
