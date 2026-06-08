from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Dict, Any, List
from datetime import datetime
from backend.services.model_registry import model_registry
from backend.services.preprocessing_engine import preprocessing_engine
from backend.services.predictor import predictor
from backend.services.explainer import explainer
from backend.db.mongodb import get_database

router = APIRouter(prefix="/predict", tags=["Prediction"])

class PredictRequest(BaseModel):
    model_key: str
    collection: str
    document: Dict[str, Any]
    is_manual: bool = False

@router.post("")
def execute_prediction(request: PredictRequest):
    model = model_registry.get_model(request.model_key)
    if not model:
        raise HTTPException(status_code=404, detail=f"Model '{request.model_key}' not found.")
        
    try:
        # 1. Preprocess the raw document dictionary into a scaled 1D numpy array
        X_scaled = preprocessing_engine.preprocess_input(request.model_key, request.document)
        
        # 2. Run NumPy feed-forward prediction
        predicted_class, probabilities = predictor.predict(request.model_key, X_scaled)
        
        # 3. Generate SHAP explanations
        explanations = explainer.explain_prediction(request.model_key, X_scaled, request.document)
        
        # 4. Save to history in MongoDB
        db = get_database()
        history_item = {
            "timestamp": datetime.utcnow().isoformat(),
            "model_key": request.model_key,
            "display_name": model["display_name"],
            "collection": request.collection,
            "document": request.document,
            "prediction": predicted_class,
            "probabilities": probabilities,
            "is_manual": request.is_manual
        }
        res = db["PredictionHistory"].insert_one(history_item)
        history_id = str(res.inserted_id)
        
        return {
            "prediction": predicted_class,
            "probabilities": probabilities,
            "explanations": explanations,
            "history_id": history_id
        }
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error running prediction: {str(e)}")
