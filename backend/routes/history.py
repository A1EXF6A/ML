import csv
import io
import tempfile
import json
from fastapi import APIRouter, HTTPException, Query, Response
from fastapi.responses import StreamingResponse, FileResponse
from typing import Dict, Any, List
from backend.db.mongodb import get_database
from openpyxl import Workbook

router = APIRouter(prefix="/history", tags=["History"])

def build_query(model_key: str = None, collection: str = None, search: str = None) -> Dict[str, Any]:
    query = {}
    if model_key:
        query["model_key"] = model_key
    if collection:
        query["collection"] = collection
    if search:
        # Search inside nested document values
        query["$or"] = [
            {"prediction": {"$regex": search, "$options": "i"}},
            {"display_name": {"$regex": search, "$options": "i"}},
            {"collection": {"$regex": search, "$options": "i"}},
            # Search flat fields
            {"document.Producto.NombreProducto": {"$regex": search, "$options": "i"}},
            {"document.Producto.Categoria": {"$regex": search, "$options": "i"}},
            {"document.NombreProducto": {"$regex": search, "$options": "i"}},
            {"document.Categoria": {"$regex": search, "$options": "i"}},
            {"document.Proveedor.NombreProveedor": {"$regex": search, "$options": "i"}},
            {"document.Sucursal.NombreSucursal": {"$regex": search, "$options": "i"}}
        ]
    return query

@router.get("")
def get_prediction_history(
    model_key: str = Query(None),
    collection: str = Query(None),
    search: str = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100)
):
    try:
        db = get_database()
        query = build_query(model_key, collection, search)
        
        skip = (page - 1) * limit
        cursor = db["PredictionHistory"].find(query).sort("timestamp", -1).skip(skip).limit(limit)
        
        history = []
        for item in cursor:
            item["_id"] = str(item["_id"])
            history.append(item)
            
        total = db["PredictionHistory"].count_documents(query)
        
        return {
            "history": history,
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/export/csv")
def export_history_csv(
    model_key: str = Query(None),
    collection: str = Query(None),
    search: str = Query(None)
):
    try:
        db = get_database()
        query = build_query(model_key, collection, search)
        cursor = db["PredictionHistory"].find(query).sort("timestamp", -1)
        
        # Write to in-memory text buffer
        output = io.StringIO()
        writer = csv.writer(output)
        
        # Header
        writer.writerow(["ID", "Fecha (UTC)", "Modelo", "Colección", "Predicción", "Probabilidades", "Ingreso Manual"])
        
        for item in cursor:
            # Flatten probabilities to a string
            probs_str = ", ".join([f"{k}: {v:.2%}" for k, v in item.get("probabilities", {}).items()])
            writer.writerow([
                str(item["_id"]),
                item["timestamp"],
                item["display_name"],
                item["collection"],
                item["prediction"],
                probs_str,
                "Sí" if item.get("is_manual") else "No"
            ])
            
        output.seek(0)
        
        return StreamingResponse(
            io.BytesIO(output.getvalue().encode("utf-8-sig")),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=historial_predicciones.csv"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/export/excel")
def export_history_excel(
    model_key: str = Query(None),
    collection: str = Query(None),
    search: str = Query(None)
):
    try:
        db = get_database()
        query = build_query(model_key, collection, search)
        cursor = db["PredictionHistory"].find(query).sort("timestamp", -1)
        
        wb = Workbook()
        ws = wb.active
        ws.title = "Historial de Predicciones"
        
        # Header styling can be basic standard
        headers = ["ID", "Fecha (UTC)", "Modelo", "Colección", "Predicción", "Probabilidades", "Ingreso Manual"]
        ws.append(headers)
        
        for item in cursor:
            probs_str = ", ".join([f"{k}: {v:.2%}" for k, v in item.get("probabilities", {}).items()])
            ws.append([
                str(item["_id"]),
                item["timestamp"],
                item["display_name"],
                item["collection"],
                item["prediction"],
                probs_str,
                "Sí" if item.get("is_manual") else "No"
            ])
            
        # Save to temp file
        temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=".xlsx")
        wb.save(temp_file.name)
        temp_file_path = temp_file.name
        temp_file.close()
        
        return FileResponse(
            temp_file_path,
            filename="historial_predicciones.xlsx",
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
