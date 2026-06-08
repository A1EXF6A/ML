import os
import random
import pandas as pd
import matplotlib.pyplot as plt

from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE

# =========================
# 1. CARGAR DATASET
# =========================
df = pd.read_csv("FactVentasCombo_dataset_ml.csv")

print("Shape del dataset:", df.shape)

# =========================
# VALIDACIÓN
# =========================
if df.empty:
    raise ValueError("❌ Dataset vacío")

if "Etiqueta" not in df.columns:
    raise ValueError("❌ No existe columna 'Etiqueta'")

# =========================
# 2. SAMPLE
# =========================
SAMPLE_SIZE = 5000
df_sample = df.sample(
    n=min(SAMPLE_SIZE, len(df)),
    random_state=random.randint(1, 1000)
)

print("Shape sample:", df_sample.shape)

# =========================
# 3. FEATURES / TARGET
# =========================
X = df_sample.drop(columns=["Etiqueta"], errors="ignore")
y = df_sample["Etiqueta"].reset_index(drop=True)

# SOLO NUMÉRICAS
X = X.select_dtypes(include=["number"]).fillna(0)

print("Shape X:", X.shape)

if X.shape[1] == 0:
    raise ValueError("❌ No hay features numéricas después de limpieza")

# =========================
# 4. ESCALADO
# =========================
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# =========================
# 5. PCA
# =========================
n_components = min(30, X_scaled.shape[1])

pca = PCA(n_components=n_components, random_state=42)
X_pca = pca.fit_transform(X_scaled)

# =========================
# 6. t-SNE
# =========================
tsne = TSNE(
    n_components=2,
    perplexity=30,
    learning_rate="auto",
    init="pca",
    random_state=42
)

X_tsne = tsne.fit_transform(X_pca)

# =========================
# 7. OUTPUT DIR
# =========================
output_dir = "tsne_output"
os.makedirs(output_dir, exist_ok=True)

# =========================
# 8. GRAFICAR
# =========================
plt.figure(figsize=(10, 7))

for clase in y.unique():

    idx = y.index[y == clase]

    plt.scatter(
        X_tsne[idx, 0],
        X_tsne[idx, 1],
        label=str(clase),
        alpha=0.6
    )

plt.title("t-SNE 2D - FactVentasCombo")
plt.xlabel("Dim 1")
plt.ylabel("Dim 2")
plt.legend()

# =========================
# 9. GUARDAR
# =========================
output_path = os.path.join(output_dir, "tsne_factventascombo.png")

plt.savefig(output_path, dpi=300, bbox_inches="tight")
plt.close()

print("🚀 Imagen guardada en:", output_path)