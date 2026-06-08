import os
import pandas as pd
import matplotlib.pyplot as plt

from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE
import random
# =========================
# 1. CARGAR DATASET
# =========================
df = pd.read_csv("dataset_nn_onehot.csv")

# =========================
# 2. MUESTRA ALEATORIA
# =========================
SAMPLE_SIZE = 5000
random_state = random.randint(1, 1000)
df_sample = df.sample(n=min(SAMPLE_SIZE, len(df)), random_state=random_state)

# =========================
# 3. FEATURES Y TARGET
# =========================
X = df_sample.drop(columns=["Target"])
y = df_sample["Target"]

# =========================
# 4. MAPEO DE ETIQUETAS (NOMBRES)
# =========================
label_map = {
    0: "Bajo costo",
    1: "Costo medio",
    2: "Alto costo"
}

# =========================
# 5. ESCALADO
# =========================
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# =========================
# 6. PCA (REDUCCIÓN PREVIA)
# =========================
pca = PCA(n_components=30, random_state=42)
X_pca = pca.fit_transform(X_scaled)

# =========================
# 7. t-SNE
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
# 8. CARPETA DE SALIDA
# =========================
output_dir = "tsne_output"
os.makedirs(output_dir, exist_ok=True)

# =========================
# 9. GRAFICAR CON LEYENDA (NOMBRES)
# =========================
plt.figure(figsize=(10, 7))

plt.scatter(
    X_tsne[y == 0, 0],
    X_tsne[y == 0, 1],
    label=label_map[0],
    alpha=0.6
)

plt.scatter(
    X_tsne[y == 1, 0],
    X_tsne[y == 1, 1],
    label=label_map[1],
    alpha=0.6
)

plt.scatter(
    X_tsne[y == 2, 0],
    X_tsne[y == 2, 1],
    label=label_map[2],
    alpha=0.6
)

plt.title(f"t-SNE 2D - Distribución de Clases")
plt.xlabel("Dimensión 1")
plt.ylabel("Dimensión 2")

plt.legend()

# =========================
# 10. GUARDAR SIN MOSTRAR
# =========================
output_path = os.path.join(output_dir, "tsne_bikes_labeled.png")
plt.savefig(output_path, dpi=300, bbox_inches="tight")
plt.close()

print(f"Imagen guardada en: {output_path}")