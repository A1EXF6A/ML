import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.config import ALLOWED_CORS_ORIGINS, API_HOST, API_PORT
from backend.services.model_registry import model_registry
from backend.services.dataset_analyzer import dataset_analyzer
from backend.services.preprocessing_engine import preprocessing_engine
from backend.routes import collections, models, predict, history

app = FastAPI(
    title="ML Prediction Platform API",
    description="Backend API for automatic model discovery, preprocessing, and SHAP prediction explanations.",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(collections.router)
app.include_router(models.router)
app.include_router(predict.router)
app.include_router(history.router)

@app.on_event("startup")
def startup_event():
    print("==================================================")
    print("Starting ML Prediction Platform Backend...")
    print("==================================================")
    
    # 1. Discover and load JSON models
    model_registry.load_models()
    
    # 2. Analyze corresponding CSV datasets
    dataset_analyzer.analyze_all()
    
    # 3. Fit scaling models in memory
    preprocessing_engine.fit_all()
    
    print("==================================================")
    print("ML Prediction Platform Backend Ready!")
    print("==================================================")

@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "ML Prediction Platform Backend is online.",
        "models_available": len(model_registry.models)
    }

if __name__ == "__main__":
    uvicorn.run("backend.main:app", host=API_HOST, port=API_PORT, reload=True)
