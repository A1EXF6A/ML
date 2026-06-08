import pandas as pd
from sklearn.preprocessing import LabelEncoder, StandardScaler

def load_data():

    df = pd.read_csv("FactAbastecimiento_dataset_ml.csv")

    # Última columna = etiqueta
    y = df.iloc[:, -1]

    # Todas las columnas excepto la última = características
    X = df.iloc[:, :-1]

    # =========================
    # CONVERSIONES BOOLEANAS
    # =========================
    X = X.replace({True: 1, False: 0})

    # =========================
    # ASEGURAR NUMÉRICO
    # =========================
    X = X.apply(pd.to_numeric, errors="coerce")

    # =========================
    # LIMPIEZA
    # =========================
    X = X.fillna(0)

    # =========================
    # LABEL ENCODING
    # =========================
    le = LabelEncoder()
    y = le.fit_transform(y)

    # =========================
    # NORMALIZACIÓN
    # =========================
    scaler = StandardScaler()
    X = scaler.fit_transform(X)

    # float32 para TensorFlow
    X = X.astype("float32")

    return X, y, le