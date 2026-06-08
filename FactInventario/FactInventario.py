from pymongo import MongoClient
import pandas as pd
import numpy as np
from sklearn.preprocessing import MinMaxScaler

# =========================
# 1. MONGO
# =========================
client = MongoClient("mongodb://localhost:27017/")
db = client["BIKES"]
collection = db["FactInventario"]

df = pd.DataFrame(list(collection.find()))

# =========================
# 2. NORMALIZAR DOCUMENTOS
# =========================
producto_df = pd.json_normalize(df["Producto"])
tiempo_df = pd.json_normalize(df["Tiempo"])
sucursal_df = pd.json_normalize(df["Sucursal"])

df = pd.concat(
    [
        df.drop(columns=["Producto", "Tiempo", "Sucursal"]),
        producto_df,
        tiempo_df,
        sucursal_df
    ],
    axis=1
)

# =========================
# 3. LIMPIEZA
# =========================
df = df.replace(
    ["Desconocido", "N/A", "", None],
    np.nan
)

numeric_cols = [
    "StockInicial",
    "StockFinal",
    "Reposiciones",
    "VentasPeriodo"
]

for col in numeric_cols:
    df[col] = pd.to_numeric(df[col], errors="coerce")

df = df.fillna(df.mean(numeric_only=True))

# =========================
# 4. FEATURE ENGINEERING
# =========================

# Inventario disponible
df["InventarioDisponible"] = (
    df["StockInicial"] +
    df["Reposiciones"]
)

# Evitar división por cero
df["InventarioDisponible"] = (
    df["InventarioDisponible"]
    .replace(0, 1)
)

# Rotación de inventario
df["IndiceRotacion"] = (
    df["VentasPeriodo"] /
    df["InventarioDisponible"]
)

# Stock sobrante
df["PorcentajeStockRestante"] = (
    df["StockFinal"] /
    df["InventarioDisponible"]
)

# =========================
# 5. TARGET POR CUANTILES
# =========================
q1 = df["IndiceRotacion"].quantile(0.33)
q2 = df["IndiceRotacion"].quantile(0.66)

def etiquetar(row):
    if row["IndiceRotacion"] <= q1:
        return 0
    elif row["IndiceRotacion"] <= q2:
        return 1
    else:
        return 2

df["Target"] = df.apply(
    etiquetar,
    axis=1
)

# =========================
# 6. ELIMINAR COLUMNAS
# =========================
df = df.drop(
    columns=[
        "_id",

        "InventarioKey",

        "ProductoKey",
        "CodigoProducto",
        "NombreProducto",

        "TiempoKey",
        "Fecha",

        "SucursalKey",
        "NombreSucursal"
    ]
)

# =========================
# 7. ONE HOT ENCODING
# =========================
categorical_cols = [
    "Marca",
    "Categoria",
    "Subcategoria",
    "TipoProducto",
    "NivelTecnologia",
    "Temporada",

    "NombreMes",

    "TipoSucursal",
    "TamanoTienda",
    "UbicacionKey"
]

df = pd.get_dummies(
    df,
    columns=categorical_cols
)

# =========================
# 8. BOOLEANOS A NUMÉRICO
# =========================
bool_cols = df.select_dtypes(
    include=["bool"]
).columns

df[bool_cols] = (
    df[bool_cols]
    .astype(np.int8)
)

# =========================
# 9. ESCALADO
# =========================
numeric_cols = [
    "StockInicial",
    "StockFinal",
    "Reposiciones",
    "VentasPeriodo",

    "InventarioDisponible",
    "IndiceRotacion",
    "PorcentajeStockRestante",

    "Dia",
    "Semana",
    "Mes",
    "Trimestre",
    "Anio"
]

scaler = MinMaxScaler()

df[numeric_cols] = scaler.fit_transform(
    df[numeric_cols]
)

# =========================
# 10. ASEGURAR NUMÉRICO
# =========================
for col in df.columns:

    if df[col].dtype == "object":
        df[col] = pd.factorize(df[col])[0]

df = df.fillna(0)

# =========================
# 11. DATASET FINAL
# =========================
X = df.drop(columns=["Target"])
y = df["Target"]

final_df = pd.concat(
    [X, y],
    axis=1
)

# =========================
# 13. EXPORTAR
# =========================
nombre_archivo = "FactInventario_dataset_ml.csv"

final_df.to_csv(
    nombre_archivo,
    index=False
)

print(f"\nDataset guardado: {nombre_archivo}")

# =========================
# RESUMEN FINAL
# =========================
counts = y.value_counts().sort_index()

nombres_clases = {
    0: "Rotación baja",
    1: "Rotación media",
    2: "Rotación alta"
}

total = len(final_df)
columnas = final_df.shape[1]

clases = " / ".join(
    [nombres_clases[c] for c in sorted(counts.index)]
)

balance = " / ".join(
    [
        f"{nombres_clases[c]}: {(counts[c] / total) * 100:.2f}%"
        for c in sorted(counts.index)
    ]
)

print(
    f"| FactInventario | "
    f"{total:,} | "
    f"{columnas} | "
    f"{clases} | "
    f"{balance} |"
)