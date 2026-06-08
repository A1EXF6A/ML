from pymongo import MongoClient
import pandas as pd
import numpy as np
from sklearn.preprocessing import LabelEncoder

client = MongoClient("mongodb://localhost:27017/")
db = client["BIKES"]

fact_fabricacion = db["FactFabricacion"]
fact_ventas = db["FactVentas"]

ventas_por_producto = {}

for v in fact_ventas.find():
    try:
        producto_key = v.get("Producto", {}).get("ProductoKey")
        if producto_key is None:
            continue

        ingreso = v.get("IngresoTotal", 0) or 0
        margen = v.get("MargenNeto", 0) or 0

        if producto_key not in ventas_por_producto:
            ventas_por_producto[producto_key] = {"ingreso": 0, "margen": 0, "count": 0}

        ventas_por_producto[producto_key]["ingreso"] += ingreso
        ventas_por_producto[producto_key]["margen"] += margen
        ventas_por_producto[producto_key]["count"] += 1

    except:
        continue


stats = list(ventas_por_producto.values())

ingresos = np.array([s["ingreso"] / max(s["count"], 1) for s in stats])
margenes = np.array([s["margen"] / max(s["count"], 1) for s in stats])

ing_mu, ing_std = ingresos.mean(), ingresos.std() + 1e-9
mar_mu, mar_std = margenes.mean(), margenes.std() + 1e-9


def score_producto(pk):
    d = ventas_por_producto.get(pk)
    if not d:
        return -1

    ing = d["ingreso"] / max(d["count"], 1)
    mar = d["margen"] / max(d["count"], 1)

    ing_z = (ing - ing_mu) / ing_std
    mar_z = (mar - mar_mu) / mar_std

    return (0.6 * ing_z) + (0.4 * mar_z)


scores = []
for v in fact_fabricacion.find():
    try:
        pk = v.get("Producto", {}).get("ProductoKey")
        s = score_producto(pk)
        scores.append(s)
    except:
        continue

scores = np.array([s for s in scores if s != -1])

q1 = np.percentile(scores, 33)
q2 = np.percentile(scores, 66)


def label(score):
    if score <= q1:
        return "Impacto bajo"
    elif score <= q2:
        return "Impacto medio"
    else:
        return "Impacto alto"


dataset = []

for f in fact_fabricacion.find():
    try:
        producto = f.get("Producto", {})
        pk = producto.get("ProductoKey")

        s = score_producto(pk)
        if s == -1:
            continue

        dataset.append({
            "UnidadesFabricadas": f.get("UnidadesFabricadas"),
            "CostoFabricacion": f.get("CostoFabricacion"),
            "NumeroComponentes": f.get("NumeroComponentes"),
            "TipoProducto": producto.get("TipoProducto"),
            "Categoria": producto.get("Categoria"),
            "Subcategoria": producto.get("Subcategoria"),
            "Marca": producto.get("Marca"),
            "NivelTecnologia": producto.get("NivelTecnologia"),
            "Temporada": producto.get("Temporada"),
            "ProductoKey": pk,
            "Etiqueta": label(s)
        })
    except:
        continue


df = pd.DataFrame(dataset)


X = df.drop(columns=["Etiqueta", "ProductoKey"])

cat_cols = X.select_dtypes(include=["object"]).columns
X_encoded = pd.get_dummies(X, columns=cat_cols)

le = LabelEncoder()
y_enc = le.fit_transform(df["Etiqueta"])

df_final = pd.DataFrame(X_encoded)
df_final["Etiqueta"] = y_enc

df_final.to_csv("FactFabricacion_dataset_ml.csv", index=False, encoding="utf-8-sig")

# =========================
# RESUMEN FINAL
# =========================
counts = df["Etiqueta"].value_counts()
total = len(df_final)
columnas = df_final.shape[1]

clases = " / ".join(counts.index.tolist())

balance = " / ".join(
    [
        f"{clase}: {(cantidad / counts.sum()) * 100:.2f}%"
        for clase, cantidad in counts.items()
    ]
)

print(
    f"| FactFabricacion | "
    f"{total:,} | "
    f"{columnas} | "
    f"{clases} | "
    f"{balance} |"
)