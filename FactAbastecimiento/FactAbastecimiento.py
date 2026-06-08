from pymongo import MongoClient
from datetime import datetime, timedelta
from collections import defaultdict
import pandas as pd
from bisect import bisect_left

from sklearn.preprocessing import LabelEncoder
from imblearn.over_sampling import SMOTE
from imblearn.under_sampling import RandomUnderSampler
from imblearn.pipeline import Pipeline
from actualizar_tiempo_abastecimiento import (
    actualizar_tiempo_abastecimiento
)
# =========================
# CONEXIÓN MONGODB
# =========================
client = MongoClient("mongodb://localhost:27017/")
db = client["BIKES"]

fact_abastecimiento = db["FactAbastecimiento"]
fact_ventas = db["FactVentas"]

actualizar_tiempo_abastecimiento(
    fact_abastecimiento,
    "abastecimiento_tiempo.csv"
)
# =========================
# FUNCIÓN DE CLASIFICACIÓN
# =========================
def clasificar(ratio):
    if ratio < 0.8:
        return "Sobreabastecido"
    elif ratio < 1.5:
        return "Adecuado"
    else:
        return "Reabastecer"

print("Cargando ventas...")

# =========================
# AGRUPAR VENTAS POR PRODUCTO
# =========================
ventas_por_producto = defaultdict(list)

for v in fact_ventas.find({}, {
    "_id": 0,
    "Producto.ProductoKey": 1,
    "CantidadVendida": 1,
    "Tiempo.Fecha": 1
}):
    try:
        producto = v["Producto"]["ProductoKey"]
        fecha = datetime.strptime(v["Tiempo"]["Fecha"], "%Y-%m-%d")
        cantidad = v.get("CantidadVendida", 0)
        ventas_por_producto[producto].append((fecha, cantidad))
    except:
        continue

# Ordenar ventas
fechas_por_producto = {}
cantidades_por_producto = {}

for k, v in ventas_por_producto.items():
    v.sort(key=lambda x: x[0])
    fechas_por_producto[k] = [i[0] for i in v]
    cantidades_por_producto[k] = [i[1] for i in v]


# =========================
# GENERAR DATASET
# =========================
dataset = []
sin_ventas = 0

print("Generando dataset...")

for a in fact_abastecimiento.find():
    try:
        producto_key = a["Producto"]["ProductoKey"]

        if producto_key not in ventas_por_producto:
            sin_ventas += 1
            continue

        fecha_ab = datetime.strptime(a["Tiempo"]["Fecha"], "%Y-%m-%d")
        fecha_fin = fecha_ab + timedelta(days=180)

        fechas = fechas_por_producto[producto_key]
        cantidades = cantidades_por_producto[producto_key]

        i1 = bisect_left(fechas, fecha_ab)
        i2 = bisect_left(fechas, fecha_fin)

        ventas_futuras = sum(cantidades[i1:i2])

        cantidad_compra = a.get("CantidadComprada", 0)

        if cantidad_compra <= 0:
            continue

        ratio = ventas_futuras / cantidad_compra

        dataset.append({
            "CantidadComprada": cantidad_compra,
            "CostoUnitarioCompra": a.get("CostoUnitarioCompra"),
            "TiempoEntregaDias": a.get("TiempoEntregaDias"),

            "Categoria": a["Producto"].get("Categoria"),
            "Subcategoria": a["Producto"].get("Subcategoria"),
            "TipoProducto": a["Producto"].get("TipoProducto"),
            "NivelTecnologia": a["Producto"].get("NivelTecnologia"),
            "Temporada": a["Producto"].get("Temporada"),

            "TipoProveedor": a["Proveedor"].get("TipoProveedor"),
            "CategoriaProveedor": a["Proveedor"].get("CategoriaProveedor"),

            "TipoSucursal": a["Sucursal"].get("TipoSucursal"),
            "TamanoTienda": a["Sucursal"].get("TamanoTienda"),

            "Mes": a["Tiempo"].get("Mes"),

            "VentasFuturas": ventas_futuras,
            "Ratio": round(ratio, 4),
            "Etiqueta": clasificar(ratio)
        })

    except:
        continue

df = pd.DataFrame(dataset)



# =========================
# PREPARACIÓN DE FEATURES
# =========================
X = df.drop(columns=["Etiqueta"])
y = df["Etiqueta"]

cat_cols = X.select_dtypes(include=["object"]).columns
X_encoded = pd.get_dummies(X, columns=cat_cols)

# Label encoding
le = LabelEncoder()
y_enc = le.fit_transform(y)


# =========================
# BALANCEO REALISTA (NO PERFECTO)
# =========================
# Ajusta aquí los niveles de balance que quieras
smote = SMOTE(
    random_state=42,
    sampling_strategy={
        0: 1100,   # Adecuado
        1: 1300    # Reabastecer
        # clase mayoritaria no se fuerza aquí
    }
)

under = RandomUnderSampler(
    random_state=42,
    sampling_strategy={
        2: 1500    # Sobreabastecido (se reduce un poco)
    }
)

pipeline = Pipeline([
    ("smote", smote),
    ("under", under)
])

X_res, y_res = pipeline.fit_resample(X_encoded, y_enc)

# =========================
# RESULTADO FINAL
# =========================
df_balanced = pd.DataFrame(X_res, columns=X_encoded.columns)
df_balanced["Etiqueta"] = le.inverse_transform(y_res)

archivo = "FactAbastecimiento_dataset_ml.csv"
df_balanced.to_csv(archivo, index=False, encoding="utf-8-sig")

# =========================
# RESUMEN FINAL
# =========================
counts = df_balanced["Etiqueta"].value_counts()
total = len(df_balanced)
columnas = len(df_balanced.columns)

balance = " / ".join(
    [
        f"{clase}: {(cantidad / total) * 100:.2f}%"
        for clase, cantidad in counts.items()
    ]
)

clases = " / ".join(counts.index.tolist())

print("| Dataset | Filas | Columnas | Clases | Balance |")
print("|---------|------:|---------:|---------|----------|")
print(
    f"| FactAbastecimiento | {total:,} | {columnas} | {clases} | {balance} |"
)