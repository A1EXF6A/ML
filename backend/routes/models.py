from fastapi import APIRouter, HTTPException
from backend.services.model_registry import model_registry
from backend.services.dataset_analyzer import dataset_analyzer

router = APIRouter(prefix="/models", tags=["Models"])

@router.get("")
def list_models():
    try:
        return model_registry.list_models()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{model_key}")
def get_model_details(model_key: str):
    model = model_registry.get_model(model_key)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    # Exclude heavy weights arrays from general details endpoint to keep payload light
    details = {
        "key": model["key"],
        "display_name": model["display_name"],
        "collection": model["collection"],
        "architecture": model["architecture"],
        "metrics": model["metrics"],
        "classes": model["classes"],
        "confusion_matrix": model.get("confusion_matrix")
    }
    return details

@router.get("/{model_key}/features")
def get_model_features(model_key: str):
    model = model_registry.get_model(model_key)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
        
    schema = dataset_analyzer.get_schema(model_key)
    if not schema:
        raise HTTPException(status_code=404, detail="Features schema not found for model")
        
    return {
        "model_key": model_key,
        "numeric": schema["numeric"],
        "categorical": schema["categorical"]
    }
