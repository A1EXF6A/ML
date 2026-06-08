from fastapi import APIRouter, HTTPException, Query
from typing import Dict, Any, List
from backend.db.mongodb import get_database
from bson import ObjectId

router = APIRouter(prefix="/collections", tags=["Collections"])

def extract_schema_fields(doc: Dict[str, Any], prefix: str = "") -> List[Dict[str, Any]]:
    fields = []
    for k, v in doc.items():
        name = f"{prefix}{k}"
        if k == "_id":
            continue
        if isinstance(v, dict) and "$oid" not in v and "$date" not in v:
            fields.extend(extract_schema_fields(v, f"{name}."))
        else:
            is_num = isinstance(v, (int, float)) and not isinstance(v, bool)
            fields.append({
                "name": name,
                "type": "numeric" if is_num else "categorical",
                "sample_val": str(v)
            })
    return fields

@router.get("")
def list_collections():
    try:
        db = get_database()
        all_cols = db.list_collection_names()
        # Filter only Fact collections and prediction history
        valid_cols = [c for c in all_cols if c.startswith("Fact") or c == "PredictionHistory"]
        
        result = []
        for col in valid_cols:
            count = db[col].estimated_document_count()
            result.append({
                "name": col,
                "count": count
            })
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error listing collections: {str(e)}")

@router.get("/{collection}/schema")
def get_collection_schema(collection: str):
    try:
        db = get_database()
        if collection not in db.list_collection_names():
            raise HTTPException(status_code=404, detail="Collection not found")
            
        # Get one document to infer schema
        doc = db[collection].find_one()
        if not doc:
            return {"collection": collection, "fields": [], "count": 0}
            
        fields = extract_schema_fields(doc)
        total_docs = db[collection].estimated_document_count()
        
        # Classify fields
        numeric_fields = [f["name"] for f in fields if f["type"] == "numeric"]
        categorical_fields = [f["name"] for f in fields if f["type"] == "categorical"]
        
        return {
            "collection": collection,
            "fields": fields,
            "numeric_count": len(numeric_fields),
            "categorical_count": len(categorical_fields),
            "total_documents": total_docs
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{collection}/documents")
def get_collection_documents(
    collection: str,
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    search_key: str = Query(None),
    search_value: str = Query(None)
):
    try:
        db = get_database()
        if collection not in db.list_collection_names():
            raise HTTPException(status_code=404, detail="Collection not found")
            
        query = {}
        if search_key and search_value:
            # Handle nested key queries or direct values
            # For exact or regex search
            query[search_key] = {"$regex": search_value, "$options": "i"}
            
        skip = (page - 1) * limit
        cursor = db[collection].find(query).skip(skip).limit(limit)
        
        documents = []
        for doc in cursor:
            # Convert ObjectId to string
            if "_id" in doc:
                doc["_id"] = str(doc["_id"])
            documents.append(doc)
            
        total = db[collection].count_documents(query)
        
        return {
            "documents": documents,
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
