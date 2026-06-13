from fastapi import APIRouter
from models.schemas import PredictRequest, PredictResponse
from services.ml_service import ml_service

router = APIRouter(prefix="/predict", tags=["predict"])


@router.post("", response_model=PredictResponse)
async def predict(request: PredictRequest):
    features = request.model_dump()
    score, level, shap_vals = ml_service.predict(features)
    return PredictResponse(
        risk_score=score,
        risk_level=level,
        shap_values=shap_vals
    )
