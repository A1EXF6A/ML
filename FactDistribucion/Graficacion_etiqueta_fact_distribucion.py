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
df = pd.read_csv(
    "dataset_distribucion_nn_onehot.csv"
)

# =========================
# 2. MUESTRA
# =========================
SAMPLE_SIZE = 5000

random_state = random.randint(
    1,
    1000
)

df_sample = df.sample(
    n=min(SAMPLE_SIZE, len(df)),
    random_state=random_state
)

# =========================
# 3. FEATURES Y TARGET
# =========================
X = df_sample.drop(
    columns=["Target"]
)

y = df_sample["Target"]

# =========================
# 4. NOMBRES DE CLASES
# =========================
label_map = {
    0: "Distribucion eficiente",
    1: "Distribucion media",
    2: "Distribucion ineficiente"
}

# =========================
# 5. ESCALADO
# =========================
scaler = StandardScaler()

X_scaled = scaler.fit_transform(X)

# =========================
# 6. PCA
# =========================
pca = PCA(
    n_components=30,
    random_state=42
)

X_pca = pca.fit_transform(
    X_scaled
)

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

X_tsne = tsne.fit_transform(
    X_pca
)

# =========================
# 8. CARPETA SALIDA
# =========================
output_dir = "tsne_output"

os.makedirs(
    output_dir,
    exist_ok=True
)

# =========================
# 9. GRAFICAR
# =========================
plt.figure(figsize=(10, 7))

for clase in [0, 1, 2]:

    plt.scatter(
        X_tsne[y == clase, 0],
        X_tsne[y == clase, 1],
        label=label_map[clase],
        alpha=0.6
    )

plt.title(
    "t-SNE 2D - FactInventario"
)

plt.xlabel("Dimension 1")
plt.ylabel("Dimension 2")

plt.legend()

# =========================
# 10. GUARDAR
# =========================
output_path = os.path.join(
    output_dir,
    "tsne_fact_distribucion.png"
)

plt.savefig(
    output_path,
    dpi=300,
    bbox_inches="tight"
)

plt.close()

print(
    f"Imagen guardada en: {output_path}"
)