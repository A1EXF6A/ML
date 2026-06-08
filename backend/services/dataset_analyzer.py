import os
import glob
import pandas as pd
import numpy as np
from typing import Dict, Any, List
from backend.config import MODEL_DIR

class DatasetAnalyzer:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(DatasetAnalyzer, cls).__new__(cls)
            cls._instance.schemas: Dict[str, Dict[str, Any]] = {}
            cls._instance.df_caches: Dict[str, pd.DataFrame] = {}
        return cls._instance

    def get_dataset_path(self, model_key: str) -> str:
        model_dir = os.path.join(MODEL_DIR, model_key)
        if not os.path.exists(model_dir):
            return ""
        csv_files = glob.glob(os.path.join(model_dir, "*_dataset_ml.csv"))
        if csv_files:
            return csv_files[0]
        return ""

    def analyze_all(self):
        from backend.services.model_registry import model_registry
        for m_key in model_registry.models.keys():
            self.analyze_model_dataset(m_key)

    def analyze_model_dataset(self, model_key: str) -> Dict[str, Any]:
        if model_key in self.schemas:
            return self.schemas[model_key]

        csv_path = self.get_dataset_path(model_key)
        if not csv_path or not os.path.exists(csv_path):
            print(f"DatasetAnalyzer: No CSV dataset found for {model_key}")
            return {}

        print(f"DatasetAnalyzer: Analyzing dataset for {model_key}...")
        try:
            # Read all rows to get exact statistics (since datasets are <= 145MB)
            # Use chunks if memory is a concern, but pandas handles 145MB easily.
            df = pd.read_csv(csv_path)
            
            # Cache DataFrame for fitting preprocessors later
            self.df_caches[model_key] = df
            
            total_rows = len(df)
            columns = list(df.columns)
            target_col = columns[-1]
            feature_cols = columns[:-1]
            
            numeric_features = []
            categorical_features: Dict[str, List[str]] = {} # e.g. "Categoria" -> ["Bikes", "Clothing", ...]
            ohe_column_map: Dict[str, str] = {} # e.g. "Categoria_Bikes" -> "Categoria"
            
            # Check unique values to separate continuous vs OHE binary columns
            for col in feature_cols:
                # Convert booleans to 1/0
                if df[col].dtype == 'bool':
                    df[col] = df[col].astype(int)
                    
                unique_vals = df[col].dropna().unique()
                is_binary = len(unique_vals) <= 2 and all(v in [0, 1, 0.0, 1.0, True, False] for v in unique_vals)
                
                if is_binary and "_" in col:
                    # Categorical OHE column
                    # Split by the last underscore
                    prefix, category = col.rsplit("_", 1)
                    if prefix not in categorical_features:
                        categorical_features[prefix] = []
                    categorical_features[prefix].append(category)
                    ohe_column_map[col] = prefix
                else:
                    # Numeric column
                    numeric_features.append(col)
            
            # Get stats for numeric columns
            numeric_details = []
            for col in numeric_features:
                stats = df[col].describe()
                numeric_details.append({
                    "name": col,
                    "min": float(stats["min"]),
                    "max": float(stats["max"]),
                    "mean": float(stats["mean"]),
                    "std": float(stats["std"]),
                    "default": float(stats["mean"])
                })
                
            categorical_details = []
            for col_name, categories in categorical_features.items():
                categorical_details.append({
                    "name": col_name,
                    "categories": categories,
                    "default": categories[0] if categories else ""
                })
                
            self.schemas[model_key] = {
                "total_rows": total_rows,
                "target_col": target_col,
                "features": feature_cols,
                "numeric": numeric_details,
                "categorical": categorical_details,
                "ohe_map": ohe_column_map
            }
            print(f"  Analyzed {model_key}: {len(numeric_details)} numeric features, {len(categorical_details)} categorical features.")
            return self.schemas[model_key]
            
        except Exception as e:
            print(f"  Error analyzing dataset for {model_key}: {e}")
            return {}

    def get_schema(self, model_key: str) -> Dict[str, Any]:
        if model_key not in self.schemas:
            return self.analyze_model_dataset(model_key)
        return self.schemas[model_key]

# Global instance
dataset_analyzer = DatasetAnalyzer()
