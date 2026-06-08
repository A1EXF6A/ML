import os
import json
from typing import Dict, Any, List
from backend.config import MODEL_DIR

class ModelRegistry:
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(ModelRegistry, cls).__new__(cls)
            cls._instance.models: Dict[str, Dict[str, Any]] = {}
            cls._instance.load_models()
        return cls._instance

    def load_models(self):
        self.models.clear()
        if not os.path.exists(MODEL_DIR):
            print(f"Model directory does not exist: {MODEL_DIR}")
            return
            
        print(f"ModelRegistry: Scanning {MODEL_DIR} for ML folders...")
        for item in os.listdir(MODEL_DIR):
            item_path = os.path.join(MODEL_DIR, item)
            if os.path.isdir(item_path) and item.startswith("ml_"):
                model_export_path = os.path.join(item_path, "best_model_full_export.json")
                if os.path.exists(model_export_path):
                    try:
                        with open(model_export_path, "r", encoding="utf-8") as f:
                            model_data = json.load(f)
                            
                        # Load confusion matrix if exists
                        cm_path = os.path.join(item_path, "confusion_matrix_best_model.json")
                        cm_data = None
                        if os.path.exists(cm_path):
                            try:
                                with open(cm_path, "r", encoding="utf-8") as cm_f:
                                    cm_data = json.load(cm_f)
                            except Exception as cm_err:
                                print(f"    Failed to load confusion matrix for {item}: {cm_err}")
                                
                        # Explicit mapping to handle correct capitalization of Fact collection names
                        COLLECTION_MAP = {
                            "ml_abastecimiento": "FactAbastecimiento",
                            "ml_distribucion": "FactDistribucion",
                            "ml_fabricacion": "FactFabricacion",
                            "ml_inventario": "FactInventario",
                            "ml_ventas": "FactVentas",
                            "ml_ventasCombo": "FactVentasCombo",
                        }
                        DISPLAY_MAP = {
                            "ml_abastecimiento": "Abastecimiento",
                            "ml_distribucion": "Distribución",
                            "ml_fabricacion": "Fabricación",
                            "ml_inventario": "Inventario",
                            "ml_ventas": "Ventas",
                            "ml_ventasCombo": "VentasCombo",
                        }
                        display_name = DISPLAY_MAP.get(item, item.replace("ml_", "").capitalize())
                        
                        self.models[item] = {
                            "key": item,
                            "display_name": display_name,
                            "collection": COLLECTION_MAP.get(item, item.replace("ml_", "Fact")),
                            "architecture": model_data.get("architecture", {}),
                            "metrics": model_data.get("metrics", {}),
                            "weights": model_data.get("weights", []),
                            "classes": model_data.get("label_encoder_classes", []),
                            "confusion_matrix": cm_data,
                            "export_path": model_export_path
                        }
                        print(f"  Loaded model: {item} ({display_name}) with {len(model_data.get('weights', []))} layers.")
                    except Exception as e:
                        print(f"  Error loading model {item}: {e}")

    def get_model(self, model_key: str) -> Dict[str, Any]:
        return self.models.get(model_key)

    def list_models(self) -> List[Dict[str, Any]]:
        return [
            {
                "key": k,
                "display_name": v["display_name"],
                "collection": v["collection"],
                "accuracy": v["metrics"].get("cv_best_test_accuracy") or v["metrics"].get("cv_mean_test_accuracy") or v["metrics"].get("final_train_accuracy_full_data", 0),
                "accuracy_full": v["metrics"].get("final_train_accuracy_full_data", 0),
                "features_count": v["architecture"].get("input_dim", 0),
                "classes": v["classes"]
            }
            for k, v in self.models.items()
        ]

# Global instance
model_registry = ModelRegistry()
