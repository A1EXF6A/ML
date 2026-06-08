import os
import pandas as pd
import matplotlib.pyplot as plt

from sklearn.preprocessing import StandardScaler
from sklearn.manifold import TSNE

# =========================
# 1. CARGAR DATASET
# =========================
df = pd.read_csv("FactVentas_dataset_ml.csv", encoding="utf-8-sig")

# =========================
# 2. MUESTRA (REPRODUCIBLE)
# =========================
df_sample = df.sample(n=min(3000, len(df)), random_state=42)

# =========================
# 3. TARGET
# =========================
y = df_sample["Etiqueta"]

# =========================
# 4. FEATURES (ONE HOT ENCODING)
# =========================
X = df_sample.drop(columns=["Etiqueta"])
X = pd.get_dummies(X)
X = X.fillna(0)

# =========================
# 5. ESCALADO
# =========================
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# =========================
# 6. t-SNE
# =========================
tsne = TSNE(
    n_components=2,
    perplexity=35,
    learning_rate="auto",
    init="pca",
    random_state=42
)

X_tsne = tsne.fit_transform(X_scaled)

# =========================
# 7. GRAFICAR
# =========================
plt.figure(figsize=(10, 7))

for cls in y.unique():
    mask = (y == cls)
    plt.scatter(
        X_tsne[mask, 0],
        X_tsne[mask, 1],
        label=cls,
        alpha=0.6
    )

plt.title("t-SNE - FactVentas (Rentabilidad)")
plt.xlabel("Dim 1")
plt.ylabel("Dim 2")
plt.legend()
plt.tight_layout()

# =========================
# 8. GUARDAR
# =========================
os.makedirs("tsne_output", exist_ok=True)

plt.savefig("tsne_output/tsne_factventas.png", dpi=300, bbox_inches="tight")
plt.close()

print("Imagen guardada en: tsne_output/tsne_factventas.png")