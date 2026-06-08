from pymongo import MongoClient
import pandas as pd
from sklearn.preprocessing import LabelEncoder

# =========================
# CONEXIÓN MONGO
# =========================
client = MongoClient("mongodb://localhost:27017/")
db = client["BIKES"]
fact_ventas = db["FactVentas"]

# =========================
# ETIQUETA BASADA EN MARGEN %
# =========================
def clasificar(margen_neto, ingreso_total):
    if ingreso_total <= 0:
        return "Venta no rentable"

    margen_ratio = margen_neto / ingreso_total

    if margen_ratio >= 0.15:
        return "Venta rentable"
    elif margen_ratio >= 0.05:
        return "Venta normal"
    else:
        return "Venta no rentable"


# =========================
# CARGA DATASET
# =========================
print("Cargando ventas...")

dataset = []

for v in fact_ventas.find():
    try:
        ingreso = v.get("IngresoTotal", 0) or 0
        margen = v.get("MargenNeto", 0) or 0

        producto = v.get("Producto", {})
        cliente = v.get("Cliente", {})
        canal = v.get("Canal", {})
        tiempo = v.get("Tiempo", {})

        dataset.append({
            # =====================
            # FEATURES (FRONT USER)
            # =====================

            # Producto
            "Subcategoria": producto.get("Subcategoria"),
            "Temporada": producto.get("Temporada"),

            # Cliente
            "SegmentoCliente": cliente.get("SegmentoCliente"),
            "GrupoEdad": cliente.get("GrupoEdad"),
            "Genero": cliente.get("Genero"),
            "NivelIngreso": cliente.get("NivelIngreso"),

            # Canal
            "TipoCanal": canal.get("TipoCanal"),

            # Venta (lo que usuario introduce)
            "CantidadVendida": v.get("CantidadVendida"),
            "PrecioUnitario": v.get("PrecioUnitario"),
            "DescuentoAplicado": v.get("DescuentoAplicado"),

            # Tiempo
            "Mes": tiempo.get("Mes"),
            "Trimestre": tiempo.get("Trimestre"),
            "EsFinDeSemana": tiempo.get("EsFinDeSemana"),

            # =====================
            # INTERNOS (solo para etiqueta)
            # =====================
            "MargenNeto": margen,
            "IngresoTotal": ingreso,

            "Etiqueta": clasificar(margen, ingreso)
        })

    except:
        continue


# =========================
# DATAFRAME
# =========================
df = pd.DataFrame(dataset)




# =========================
# PREPROCESAMIENTO ML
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
# GUARDAR DATASET
# =========================
archivo = "FactVentas_dataset_ml.csv"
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
    f"| FactVentas | "
    f"{total:,} | "
    f"{columnas} | "
    f"{clases} | "
    f"{balance} |"
)