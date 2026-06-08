import os

# MongoDB Connection settings
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
DATABASE_NAME = os.getenv("DATABASE_NAME", "BIKES")

# Workspace and Model Registry Paths
WORKSPACE_DIR = r"d:\universidad\septimo\IDN\PROYE\Etiquetacion"
MODEL_DIR = WORKSPACE_DIR

# FastAPI settings
API_HOST = "127.0.0.1"
API_PORT = 8000
ALLOWED_CORS_ORIGINS = [
    "http://localhost:5173",  # Vite default port
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "*"
]
