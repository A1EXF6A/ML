import os
import pandas as pd
import matplotlib.pyplot as plt
import random

from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE

# ==========================================
# 1. CARGAR DATASET
# ==========================================
df = pd.read_csv("FactAbastecimiento_dataset_ml.csv")

df_sample = df.sample(n=min(5000, len(df)), random_state=42)

# TARGET CORRECTO
y = df_sample["Etiqueta"].reset_index(drop=True)

# FEATURES (todo menos Etiqueta)
X = df_sample.drop(columns=["Etiqueta"])
X = X.select_dtypes(include=["number"]).fillna(0).reset_index(drop=True)

# ==========================================
# 2. ESCALADO
# ==========================================
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# ==========================================
# 3. PCA
# ==========================================
pca = PCA(n_components=min(10, X_scaled.shape[1]), random_state=42)
X_pca = pca.fit_transform(X_scaled)

# ==========================================
# 4. t-SNE
# ==========================================
tsne = TSNE(
    n_components=2,
    perplexity=50,
    learning_rate=200,
    early_exaggeration=24,
    max_iter=2000,
    init="pca",
    random_state=42
)

X_tsne = tsne.fit_transform(X_pca)

# ==========================================
# 5. CARPETA OUTPUT
# ==========================================
os.makedirs("tsne_output", exist_ok=True)

# ==========================================
# 6. GRAFICAR
# ==========================================
plt.figure(figsize=(10, 7))

y_values = y.values

for cls in sorted(y.unique()):
    mask = (y_values == cls)

    plt.scatter(
        X_tsne[mask, 0],
        X_tsne[mask, 1],
        label=str(cls),
        alpha=0.65,
        s=12
    )

plt.title("t-SNE - Etiquetas de Abastecimiento")
plt.xlabel("Dim 1")
plt.ylabel("Dim 2")
plt.legend()

# ==========================================
# 7. GUARDAR
# ==========================================
plt.savefig("tsne_output/tsne_abastecimiento.png", dpi=300, bbox_inches="tight")
plt.close()

print("✅ Imagen generada correctamente")