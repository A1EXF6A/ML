import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, Any, List, Tuple
from sklearn.preprocessing import StandardScaler, MinMaxScaler
from backend.db.mongodb import get_database
from backend.services.dataset_analyzer import dataset_analyzer
from backend.services.model_registry import model_registry

class PreprocessingEngine:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(PreprocessingEngine, cls).__new__(cls)
            cls._instance.standard_scalers: Dict[str, StandardScaler] = {}
            cls._instance.minmax_scalers: Dict[str, MinMaxScaler] = {}
            cls._instance.minmax_ranges: Dict[str, Dict[str, Tuple[float, float]]] = {}
        return cls._instance

    def fit_all(self):
        print("PreprocessingEngine: Fitting scalers for all models...")
        for m_key in model_registry.models.keys():
            self.fit_scalers_for_model(m_key)

    def fit_scalers_for_model(self, model_key: str):
        schema = dataset_analyzer.get_schema(model_key)
        df = dataset_analyzer.df_caches.get(model_key)
        
        if df is None:
            print(f"  No cached DataFrame for {model_key}, skipping fitting.")
            return

        try:
            # 1. Fit StandardScaler on the OHE features (columns of CSV except the last target column)
            feature_cols = list(df.columns)[:-1]
            X = df[feature_cols].copy()
            
            # Clean up bools and ensure numeric
            X = X.replace({True: 1, False: 0})
            X = X.apply(pd.to_numeric, errors="coerce").fillna(0)
            
            scaler = StandardScaler()
            scaler.fit(X)
            self.standard_scalers[model_key] = scaler
            print(f"  Fitted StandardScaler for {model_key} on {len(feature_cols)} features.")
            
            # 2. Re-fit MinMaxScaler ranges for FactDistribucion and FactInventario
            # In these models, MinMaxScaler was applied to the raw numeric columns before get_dummies.
            # Since the CSV already contains scaled columns, we fit the MinMaxScaler based on raw values from MongoDB.
            if model_key in ["ml_distribucion", "ml_inventario"]:
                self.minmax_ranges[model_key] = {}
                db = get_database()
                col_name = "FactDistribucion" if model_key == "ml_distribucion" else "FactInventario"
                
                # We can fetch a sample of documents to establish ranges, or aggregate to find min/max
                # Using aggregate is very clean and fast
                pipeline = []
                # Define numeric columns to fetch/aggregate
                if model_key == "ml_distribucion":
                    numeric_cols = [
                        "PedidosDespachados", "CostoEnvioTotal", "TiempoEntregaPromedio",
                        "CostoBase", "CostoPorUnidad"
                    ]
                else: # ml_inventario
                    numeric_cols = [
                        "StockInicial", "StockFinal", "Reposiciones", "VentasPeriodo"
                    ]
                    
                group_stage = {"_id": None}
                for c in numeric_cols:
                    group_stage[f"min_{c}"] = {"$min": f"${c}"}
                    group_stage[f"max_{c}"] = {"$max": f"${c}"}
                    
                pipeline.append({"$group": group_stage})
                
                try:
                    res = list(db[col_name].aggregate(pipeline))
                    if res:
                        stats = res[0]
                        # Store ranges in memory
                        for c in numeric_cols:
                            c_min = stats.get(f"min_{c}", 0.0) or 0.0
                            c_max = stats.get(f"max_{c}", 1.0) or 1.0
                            if c_min == c_max:
                                c_max += 1.0
                            self.minmax_ranges[model_key][c] = (float(c_min), float(c_max))
                        
                        # Add computed/date ranges manually or infer them
                        # Time attributes like Dia, Semana, Mes, Trimestre, Anio
                        self.minmax_ranges[model_key]["Dia"] = (1.0, 31.0)
                        self.minmax_ranges[model_key]["Semana"] = (1.0, 53.0)
                        self.minmax_ranges[model_key]["Mes"] = (1.0, 12.0)
                        self.minmax_ranges[model_key]["Trimestre"] = (1.0, 4.0)
                        self.minmax_ranges[model_key]["Anio"] = (2011.0, 2016.0) # approximate
                        
                        if model_key == "ml_distribucion":
                            # CostoPorPedido and IndiceDistribucion ranges (approximate from dataset or calculated)
                            # We can also fetch them from dataset min/max directly if they are already scaled [0,1],
                            # but let's calculate them using raw CostoEnvioTotal, TiempoEntregaPromedio, PedidosDespachados ranges!
                            min_pedidos = max(self.minmax_ranges[model_key]["PedidosDespachados"][0], 1.0)
                            max_pedidos = max(self.minmax_ranges[model_key]["PedidosDespachados"][1], 1.0)
                            
                            self.minmax_ranges[model_key]["CostoPorPedido"] = (
                                self.minmax_ranges[model_key]["CostoEnvioTotal"][0] / max_pedidos,
                                self.minmax_ranges[model_key]["CostoEnvioTotal"][1] / min_pedidos
                            )
                            self.minmax_ranges[model_key]["IndiceDistribucion"] = (
                                (self.minmax_ranges[model_key]["CostoEnvioTotal"][0] * self.minmax_ranges[model_key]["TiempoEntregaPromedio"][0]) / max_pedidos,
                                (self.minmax_ranges[model_key]["CostoEnvioTotal"][1] * self.minmax_ranges[model_key]["TiempoEntregaPromedio"][1]) / min_pedidos
                            )
                        else: # ml_inventario
                            # InventarioDisponible, IndiceRotacion, PorcentajeStockRestante
                            # InventarioDisponible = StockInicial + Reposiciones
                            min_inv = max(self.minmax_ranges[model_key]["StockInicial"][0] + self.minmax_ranges[model_key]["Reposiciones"][0], 1.0)
                            max_inv = max(self.minmax_ranges[model_key]["StockInicial"][1] + self.minmax_ranges[model_key]["Reposiciones"][1], 1.0)
                            
                            self.minmax_ranges[model_key]["InventarioDisponible"] = (min_inv, max_inv)
                            self.minmax_ranges[model_key]["IndiceRotacion"] = (
                                self.minmax_ranges[model_key]["VentasPeriodo"][0] / max_inv,
                                self.minmax_ranges[model_key]["VentasPeriodo"][1] / min_inv
                            )
                            self.minmax_ranges[model_key]["PorcentajeStockRestante"] = (
                                self.minmax_ranges[model_key]["StockFinal"][0] / max_inv,
                                self.minmax_ranges[model_key]["StockFinal"][1] / min_inv
                            )
                        print(f"  Constructed MinMaxScaler ranges for {model_key} from MongoDB statistics.")
                except Exception as e:
                    print(f"  Failed to aggregate MongoDB stats for {model_key}: {e}. Using fallback ranges.")
                    # Fallback default ranges if DB queries fail
                    self.minmax_ranges[model_key] = {}
        except Exception as e:
            print(f"  Error fitting preprocessors for {model_key}: {e}")

    def flatten_document(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        """Flattens a nested MongoDB document, saving both dotted path and basename keys."""
        flat = {}
        for k, v in doc.items():
            if isinstance(v, dict) and "$oid" not in v and "$date" not in v:
                for sub_k, sub_v in self.flatten_document(v).items():
                    flat[f"{k}.{sub_k}"] = sub_v
                    flat[sub_k] = sub_v
            else:
                flat[k] = v
        return flat

    def extract_temporal_features(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        """Extracts day, month, year, week, etc. from any detected Date field."""
        flat_doc = self.flatten_document(doc)
        date_val = flat_doc.get("Fecha") or flat_doc.get("Tiempo.Fecha")
        
        temporal = {}
        if date_val:
            try:
                if isinstance(date_val, datetime):
                    dt = date_val
                else:
                    # Parse YYYY-MM-DD
                    dt = datetime.strptime(str(date_val).split("T")[0], "%Y-%m-%d")
                    
                temporal["Dia"] = dt.day
                temporal["Mes"] = dt.month
                temporal["Anio"] = dt.year
                temporal["Semana"] = dt.isocalendar()[1]
                temporal["Trimestre"] = (dt.month - 1) // 3 + 1
                temporal["EsFinDeSemana"] = 1 if dt.weekday() >= 5 else 0
                
                # Month names matching OHE
                meses_ohe = {
                    1: "Enero", 2: "Febrero", 3: "Marzo", 4: "Abril", 5: "Mayo",
                    6: "Junio", 7: "Julio", 8: "Agosto", 9: "Septiembre", 10: "Octubre",
                    11: "Noviembre", 12: "Diciembre"
                }
                temporal["NombreMes"] = meses_ohe.get(dt.month, "")
            except Exception as e:
                print(f"Error parsing date {date_val}: {e}")
        return temporal

    def compute_derived_features(self, model_key: str, flat_doc: Dict[str, Any]) -> Dict[str, Any]:
        """Computes derived variables (e.g. ratios, indices, totals) matching training scripts."""
        derived = {}
        
        # 1. ml_abastecimiento: VentasFuturas, Ratio
        if model_key == "ml_abastecimiento":
            # If not passed manually, lookup from MongoDB
            ventas_futuras = flat_doc.get("VentasFuturas")
            cantidad_compra = float(flat_doc.get("CantidadComprada", 1.0) or 1.0)
            
            if ventas_futuras is None:
                # Query database
                producto_key = flat_doc.get("ProductoKey") or flat_doc.get("Producto.ProductoKey")
                fecha_str = flat_doc.get("Fecha") or flat_doc.get("Tiempo.Fecha")
                
                if producto_key and fecha_str:
                    try:
                        db = get_database()
                        fecha_ab = datetime.strptime(str(fecha_str).split("T")[0], "%Y-%m-%d")
                        fecha_fin = fecha_ab + timedelta(days=180)
                        
                        # Sum CantidadVendida in FactVentas for this product and range
                        pipeline = [
                            {"$match": {
                                "Producto.ProductoKey": int(producto_key),
                                "Tiempo.Fecha": {
                                    "$gte": fecha_ab.strftime("%Y-%m-%d"),
                                    "$lt": fecha_fin.strftime("%Y-%m-%d")
                                }
                            }},
                            {"$group": {
                                "_id": None,
                                "total": {"$sum": "$CantidadVendida"}
                            }}
                        ]
                        res = list(db["FactVentas"].aggregate(pipeline))
                        ventas_futuras = float(res[0]["total"]) if res else 0.0
                    except Exception as e:
                        print(f"Error computing VentasFuturas from DB: {e}")
                        ventas_futuras = 0.0
                else:
                    ventas_futuras = 0.0
                    
            derived["VentasFuturas"] = float(ventas_futuras)
            derived["Ratio"] = round(float(ventas_futuras) / max(cantidad_compra, 1.0), 4)

        # 2. ml_distribucion: CostoPorPedido, IndiceDistribucion
        elif model_key == "ml_distribucion":
            pedidos = float(flat_doc.get("PedidosDespachados", 1.0) or 1.0)
            costo = float(flat_doc.get("CostoEnvioTotal", 0.0) or 0.0)
            tiempo = float(flat_doc.get("TiempoEntregaPromedio", 0.0) or 0.0)
            
            pedidos_safe = 1.0 if pedidos == 0 else pedidos
            derived["CostoPorPedido"] = costo / pedidos_safe
            derived["IndiceDistribucion"] = (costo * tiempo) / pedidos_safe

        # 3. ml_inventario: InventarioDisponible, IndiceRotacion, PorcentajeStockRestante
        elif model_key == "ml_inventario":
            stock_ini = float(flat_doc.get("StockInicial", 0.0) or 0.0)
            stock_fin = float(flat_doc.get("StockFinal", 0.0) or 0.0)
            reposiciones = float(flat_doc.get("Reposiciones", 0.0) or 0.0)
            ventas = float(flat_doc.get("VentasPeriodo", 0.0) or 0.0)
            
            inv_disp = stock_ini + reposiciones
            inv_disp_safe = 1.0 if inv_disp == 0 else inv_disp
            
            derived["InventarioDisponible"] = inv_disp_safe
            derived["IndiceRotacion"] = ventas / inv_disp_safe
            derived["PorcentajeStockRestante"] = stock_fin / inv_disp_safe

        # 4. ml_ventasCombo: maps product keys and properties
        elif model_key == "ml_ventasCombo":
            # Ventas Combo extracts product details for P1 and P2
            # Let's check flat doc fields (e.g. Subcategoria_P1, Price_P1, etc.)
            # If they are not passed, let's extract them if ComboProductoKey or ProductoKey1/2 is provided
            pass
            
        return derived

    def preprocess_input(self, model_key: str, raw_input: Dict[str, Any]) -> np.ndarray:
        """Transforms a raw document/form dictionary into a fully preprocessed 1D float32 numpy array."""
        schema = dataset_analyzer.get_schema(model_key)
        if not schema:
            raise ValueError(f"No schema found for model: {model_key}")
            
        # 1. Flatten document and extract date fields
        flat_doc = self.flatten_document(raw_input)
        temporal = self.extract_temporal_features(raw_input)
        flat_doc.update(temporal)
        
        # 2. Compute derived features
        derived = self.compute_derived_features(model_key, flat_doc)
        flat_doc.update(derived)
        
        # 3. Scale numeric features with MinMaxScaler if needed
        processed_numeric = {}
        for num_feat in schema["numeric"]:
            name = num_feat["name"]
            val = flat_doc.get(name)
            if val is None:
                val = num_feat["default"] # fallback to mean
            else:
                try:
                    val = float(val)
                except:
                    val = num_feat["default"]
                    
            # Apply MinMaxScaler for Distribucion and Inventario
            if model_key in ["ml_distribucion", "ml_inventario"] and name in self.minmax_ranges.get(model_key, {}):
                c_min, c_max = self.minmax_ranges[model_key][name]
                val = (val - c_min) / (c_max - c_min)
                val = max(0.0, min(1.0, val)) # clip
                
            processed_numeric[name] = val
            
        # 4. Process categorical features with OHE
        processed_categorical = {}
        for cat_feat in schema["categorical"]:
            name = cat_feat["name"]
            val = flat_doc.get(name)
            
            # Map clean category OHE columns
            for cat_option in cat_feat["categories"]:
                ohe_col = f"{name}_{cat_option}"
                # If input value matches the option, set OHE to 1, else 0
                if val is not None and str(val).strip().lower() == str(cat_option).strip().lower():
                    processed_categorical[ohe_col] = 1.0
                else:
                    processed_categorical[ohe_col] = 0.0

        # 5. Build final feature dictionary in the exact column ordering
        final_features_dict = {}
        for col in schema["features"]:
            if col in processed_numeric:
                final_features_dict[col] = processed_numeric[col]
            elif col in processed_categorical:
                final_features_dict[col] = processed_categorical[col]
            else:
                # Fallback / boolean column
                val = flat_doc.get(col)
                if val in [True, "True", 1, 1.0, "1"]:
                    final_features_dict[col] = 1.0
                else:
                    final_features_dict[col] = 0.0

        # Convert to a DataFrame (1 row) to apply StandardScaler
        df_row = pd.DataFrame([final_features_dict])
        
        # Apply fitted StandardScaler
        scaler = self.standard_scalers.get(model_key)
        if scaler:
            X_scaled = scaler.transform(df_row)
        else:
            X_scaled = df_row.to_numpy()
            
        return X_scaled.astype("float32")[0]

# Global instance
preprocessing_engine = PreprocessingEngine()
