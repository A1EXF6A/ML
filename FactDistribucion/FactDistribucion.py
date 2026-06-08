from pymongo import MongoClient
import pandas as pd
import numpy as np
from sklearn.preprocessing import MinMaxScaler

# =========================
# 1. MONGO
# =========================
client = MongoClient("mongodb://localhost:27017/")
db = client["BIKES"]
collection = db["FactDistribucion"]

print("Cargando datos desde MongoDB...")

df = pd.DataFrame(list(collection.find()))

print("Registros encontrados:", len(df))

# =========================
# 2. NORMALIZAR DOCUMENTOS
# =========================
tiempo_df = pd.json_normalize(df["Tiempo"])
sucursal_df = pd.json_normalize(df["Sucursal"])
ubicacion_df = pd.json_normalize(df["Ubicacion"])
metodo_df = pd.json_normalize(df["MetodoEnvio"])

df = pd.concat(
    [
        df.drop(
            columns=[
                "Tiempo",
                "Sucursal",
                "Ubicacion",
                "MetodoEnvio"
            ]
        ),
        tiempo_df,
        sucursal_df,
        ubicacion_df,
        metodo_df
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
    "PedidosDespachados",
    "CostoEnvioTotal",
    "TiempoEntregaPromedio",
    "CostoBase",
    "CostoPorUnidad"
]

for col in numeric_cols:
    df[col] = pd.to_numeric(
        df[col],
        errors="coerce"
    )

df = df.fillna(df.mean(numeric_only=True))

# =========================
# 4. FEATURE ENGINEERING
# =========================

# Evitar división por cero
df["PedidosDespachados"] = (
    df["PedidosDespachados"]
    .replace(0, 1)
)

df["CostoPorPedido"] = (
    df["CostoEnvioTotal"]
    / df["PedidosDespachados"]
)

df["IndiceDistribucion"] = (
    df["CostoEnvioTotal"]
    * df["TiempoEntregaPromedio"]
) / df["PedidosDespachados"]

# =========================
# 5. TARGET MULTICLASE
# =========================
q1 = df["IndiceDistribucion"].quantile(0.33)
q2 = df["IndiceDistribucion"].quantile(0.66)

def etiquetar(row):

    if row["IndiceDistribucion"] <= q1:
        return 0

    elif row["IndiceDistribucion"] <= q2:
        return 1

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

        "DistribucionKey",

        "TiempoKey",
        "Fecha",

        "SucursalKey",
        "NombreSucursal",

        "UbicacionKey",

        "MetodoEnvioKey",
        "NombreMetodoEnvio"
    ]
)

# =========================
# 7. ONE HOT ENCODING
# =========================
categorical_cols = [

    "NombreMes",

    "TipoSucursal",
    "TamanoTienda",

    "Pais",
    "Region",
    "EstadoProvincia",
    "Ciudad",
    "ZonaComercial"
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

    "PedidosDespachados",
    "CostoEnvioTotal",
    "TiempoEntregaPromedio",

    "CostoBase",
    "CostoPorUnidad",

    "CostoPorPedido",
    "IndiceDistribucion",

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
        df[col] = pd.factorize(
            df[col]
        )[0]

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
# MOSTRAR COLUMNAS
# =========================


counts = final_df["Target"].value_counts().sort_index()

nombres = {
    0: "Baja eficiencia",
    1: "Eficiencia media",
    2: "Alta eficiencia"
}

total = len(final_df)
columnas = final_df.shape[1]

clases = " / ".join(
    [nombres[c] for c in sorted(counts.index)]
)

balance = " / ".join(
    [
        f"{nombres[c]}: {(counts[c] / total) * 100:.2f}%"
        for c in sorted(counts.index)
    ]
)

print(
    f"| FactDistribucion | "
    f"{total:,} | "
    f"{columnas} | "
    f"{clases} | "
    f"{balance} |"
)


# =========================
# EXPORTAR
# =========================
archivo = "FactDistribucion_dataset_ml.csv"

final_df.to_csv(
    archivo,
    index=False
)

print("\n==============================")
print("ARCHIVO GENERADO")
print("==============================")
print(archivo)

print("\nDataset de distribución listo.")