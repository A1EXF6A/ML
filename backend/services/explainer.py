import numpy as np
from typing import Dict, Any, List
from backend.services.dataset_analyzer import dataset_analyzer
from backend.services.predictor import predictor
from backend.services.model_registry import model_registry

class Explainer:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(Explainer, cls).__new__(cls)
        return cls._instance

    def explain_prediction(self, model_key: str, X_scaled: np.ndarray, raw_input: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Calculates SHAP-like contributions for the predicted class.
        
        It groups one-hot encoded categories back into their original fields
        for clear, clean UI visualization.
        """
        schema = dataset_analyzer.get_schema(model_key)
        model = model_registry.get_model(model_key)
        classes = model["classes"]
        
        # 1. Run baseline prediction
        probs = predictor.predict_probs(model_key, X_scaled)
        pred_idx = int(np.argmax(probs))
        pred_class = str(classes[pred_idx])
        baseline_prob = float(probs[pred_idx])
        
        # We define baseline vector as 0 since data is standardized
        # Let's compute attributions
        attributions = []
        
        # A. Numeric Features
        for num_feat in schema["numeric"]:
            name = num_feat["name"]
            # Find the index of this feature in the ordering
            try:
                feat_idx = schema["features"].index(name)
                # Create a perturbed input where this feature is set to 0 (its mean)
                X_perturbed = X_scaled.copy()
                X_perturbed[feat_idx] = 0.0
                
                # Get new probability for the same class
                new_probs = predictor.predict_probs(model_key, X_perturbed)
                attrib_val = baseline_prob - float(new_probs[pred_idx])
                
                attributions.append({
                    "feature": name,
                    "type": "numeric",
                    "value": float(raw_input.get(name, 0.0) or 0.0),
                    "impact": attrib_val
                })
            except ValueError:
                continue

        # B. Categorical Features (Grouped OHE columns)
        # We group all OHE columns of each prefix
        for cat_feat in schema["categorical"]:
            name = cat_feat["name"]
            categories = cat_feat["categories"]
            
            # Find all indexes of this OHE group
            group_indexes = []
            for cat in categories:
                col_name = f"{name}_{cat}"
                if col_name in schema["features"]:
                    group_indexes.append(schema["features"].index(col_name))
            
            if not group_indexes:
                continue
                
            # Create perturbed input where ALL categories in this group are set to 0 (deactivated)
            X_perturbed = X_scaled.copy()
            for idx in group_indexes:
                X_perturbed[idx] = 0.0
                
            new_probs = predictor.predict_probs(model_key, X_perturbed)
            attrib_val = baseline_prob - float(new_probs[pred_idx])
            
            # Get original category value
            original_val = raw_input.get(name) or raw_input.get(f"{name.split('.')[-1]}")
            if original_val is None:
                # search nested fields
                for k, v in raw_input.items():
                    if isinstance(v, dict) and name in v:
                        original_val = v[name]
                        
            attributions.append({
                "feature": name,
                "type": "categorical",
                "value": str(original_val or "Default"),
                "impact": attrib_val
            })
            
        # Sort by absolute impact descending
        attributions.sort(key=lambda x: abs(x["impact"]), reverse=True)
        return attributions

# Global instance
explainer = Explainer()
