from pymongo import MongoClient
import pandas as pd
from sklearn.preprocessing import LabelEncoder

# =========================
# CONEXIÓN MONGO
# =========================
client = MongoClient("mongodb://localhost:27017/")
db = client["BIKES"]

fact_combo = db["FactVentasCombo"]
fact_ventas = db["FactVentas"]

# =========================
# AUXILIAR: PRODUCTOS + PRECIOS
# =========================
print("Indexando FactVentas...")

productos = {}
precios = {}

for v in fact_ventas.find({}, {"Producto": 1, "PrecioUnitario": 1, "DescuentoAplicado": 1}):

    p = v.get("Producto", {})
    key = p.get("ProductoKey")

    if key:

        productos[key] = {
            "Subcategoria": p.get("Subcategoria"),
            "Temporada": p.get("Temporada")
        }

        precios[key] = {
            "PrecioUnitario": v.get("PrecioUnitario", 0),
            "DescuentoAplicado": v.get("DescuentoAplicado", 0)
        }

print("Productos indexados:", len(productos))


# =========================
# ETIQUETA
# =========================
def clasificar(margen_neto, ingreso_total):

    if ingreso_total <= 0:
        return "Venta no rentable"

    margen_ratio = margen_neto / ingreso_total

    if margen_ratio >= 0.10:
        return "Venta rentable"
    elif margen_ratio >= 0.04:
        return "Venta normal"
    else:
        return "Venta no rentable"


# =========================
# DATASET
# =========================
print("\nCargando combos...")

dataset = []

for v in fact_combo.find():
    try:

        combo = v.get("ComboProducto", {})

        p1 = productos.get(combo.get("ProductoKey1"), {})
        p2 = productos.get(combo.get("ProductoKey2"), {})

        pr1 = precios.get(combo.get("ProductoKey1"), {})
        pr2 = precios.get(combo.get("ProductoKey2"), {})

        ingreso = v.get("IngresoTotal", 0) or 0
        margen = v.get("MargenNeto", 0) or 0
        descuento_total = v.get("DescuentoTotal", 0) or 0

        dataset.append({

            # =====================
            # PRODUCTO 1
            # =====================
            "Subcategoria_P1": p1.get("Subcategoria"),
            "Temporada_P1": p1.get("Temporada"),
            "PrecioUnitario_P1": pr1.get("PrecioUnitario", 0),
            "DescuentoAplicado_P1": pr1.get("DescuentoAplicado", 0),

            # =====================
            # PRODUCTO 2
            # =====================
            "Subcategoria_P2": p2.get("Subcategoria"),
            "Temporada_P2": p2.get("Temporada"),
            "PrecioUnitario_P2": pr2.get("PrecioUnitario", 0),
            "DescuentoAplicado_P2": pr2.get("DescuentoAplicado", 0),

            # =====================
            # FEATURES INPUT
            # =====================
            "CantidadProducto1": v.get("CantidadProducto1"),
            "CantidadProducto2": v.get("CantidadProducto2"),

            # =====================
            # INTERNOS
            # =====================
            "MargenNeto": margen,
            "IngresoTotal": ingreso,

            # =====================
            # ETIQUETA
            # =====================
            "Etiqueta": clasificar(margen, ingreso)

        })

    except:
        continue


# =========================
# DATAFRAME
# =========================
df = pd.DataFrame(dataset)


# =========================
# PREPROCESSING ML
# =========================
X = df.drop(columns=["Etiqueta", "MargenNeto", "IngresoTotal"])
y = df["Etiqueta"]

cat_cols = X.select_dtypes(include=["object"]).columns
X_encoded = pd.get_dummies(X, columns=cat_cols)

le = LabelEncoder()
y_enc = le.fit_transform(y)

df_final = pd.DataFrame(X_encoded)
df_final["Etiqueta"] = y_enc


# =========================
# GUARDAR
# =========================
archivo = "FactVentasCombo_dataset_ml.csv"
df_final.to_csv(archivo, index=False, encoding="utf-8-sig")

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
    f"| FactVentasCombo | "
    f"{total:,} | "
    f"{columnas} | "
    f"{clases} | "
    f"{balance} |"
)