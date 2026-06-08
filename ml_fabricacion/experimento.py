import numpy as np
import pandas as pd
import json

from sklearn.model_selection import StratifiedKFold
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, confusion_matrix

import matplotlib.pyplot as plt
import seaborn as sns

from data_loader import load_data
from model_builder import build_model
from model_selector import validate_configs

# =========================
# LOAD DATA
# =========================
X, y, le = load_data()
input_dim = X.shape[1]

# =========================
# HYPERPARAMETERS
# =========================
param_sets = [

    {"lr": 0.01,   "layers": [6],      "activation": "relu", "epochs": 80},

    {"lr": 0.005,  "layers": [8],      "activation": "elu",  "epochs": 100},

    {"lr": 0.001,  "layers": [10],     "activation": "relu", "epochs": 120},

    {"lr": 0.001,  "layers": [8, 6],   "activation": "selu", "epochs": 120},

    {"lr": 0.0005, "layers": [10, 8],  "activation": "tanh", "epochs": 140},

]

param_sets = validate_configs(
    X,
    param_sets,
    input_dim,
    build_model
)

# =========================
# K-FOLD DECISION
# =========================
USE_KFOLD = X.shape[0] <= 50000

results = []
run_id = 0

best_model = None
best_score = -1
best_params = None

# =========================
# TRAINING
# =========================
if USE_KFOLD:

    print("\n===================================")
    print("USANDO K-FOLD (3 FOLDS)")
    print("===================================")

    skf = StratifiedKFold(
        n_splits=3,
        shuffle=True,
        random_state=42
    )

    for p in param_sets:

        print("\n==============================")
        print("MODELO:", p)
        print("==============================")

        train_scores = []
        test_scores = []

        for fold, (train_idx, test_idx) in enumerate(skf.split(X, y)):

            run_id += 1

            X_train, X_test = X[train_idx], X[test_idx]
            y_train, y_test = y[train_idx], y[test_idx]

            model = build_model(
                input_dim=input_dim,
                layer_neurons=p["layers"],
                lr=p["lr"],
                activation=p["activation"]
            )

            model.fit(
                X_train,
                y_train,
                epochs=p["epochs"],
                batch_size=128,
                verbose=0
            )

            y_train_pred = np.argmax(
                model.predict(X_train, verbose=0),
                axis=1
            )

            y_test_pred = np.argmax(
                model.predict(X_test, verbose=0),
                axis=1
            )

            train_acc = accuracy_score(
                y_train,
                y_train_pred
            )

            test_acc = accuracy_score(
                y_test,
                y_test_pred
            )

            train_scores.append(train_acc)
            test_scores.append(test_acc)

            print(
                f"FOLD {fold+1} | "
                f"Train={train_acc:.4f} | "
                f"Test={test_acc:.4f}"
            )

            results.append({
                "run": run_id,
                "fold": fold + 1,
                "layers": str(p["layers"]),
                "lr": p["lr"],
                "activation": p["activation"],
                "epochs": p["epochs"],
                "train_acc": train_acc,
                "test_acc": test_acc,
                "overfit_gap": train_acc - test_acc
            })

        mean_train = float(np.mean(train_scores))
        mean_test = float(np.mean(test_scores))

        print("\n--- RESUMEN MODELO ---")
        print("Train mean:", mean_train)
        print("Test mean:", mean_test)

        if mean_test > best_score:
            best_score = mean_test
            best_params = p

else:

    print("\n===================================")
    print("DATASET GRANDE -> HOLDOUT 80/20")
    print("===================================")

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        stratify=y,
        random_state=42
    )

    for p in param_sets:

        print("\n==============================")
        print("MODELO:", p)
        print("==============================")

        run_id += 1

        model = build_model(
            input_dim=input_dim,
            layer_neurons=p["layers"],
            lr=p["lr"],
            activation=p["activation"]
        )

        model.fit(
            X_train,
            y_train,
            epochs=p["epochs"],
            batch_size=128,
            verbose=0
        )

        y_train_pred = np.argmax(
            model.predict(X_train, verbose=0),
            axis=1
        )

        y_test_pred = np.argmax(
            model.predict(X_test, verbose=0),
            axis=1
        )

        train_acc = accuracy_score(
            y_train,
            y_train_pred
        )

        test_acc = accuracy_score(
            y_test,
            y_test_pred
        )

        print(
            f"Train={train_acc:.4f} | "
            f"Test={test_acc:.4f}"
        )

        results.append({
            "run": run_id,
            "fold": 1,
            "layers": str(p["layers"]),
            "lr": p["lr"],
            "activation": p["activation"],
            "epochs": p["epochs"],
            "train_acc": train_acc,
            "test_acc": test_acc,
            "overfit_gap": train_acc - test_acc
        })

        if test_acc > best_score:
            best_score = test_acc
            best_params = p

# =========================
# SAVE RESULTS
# =========================
df = pd.DataFrame(results)
df.to_csv("kfold_results.csv", index=False)

# =========================
# RETRAIN BEST MODEL
# =========================
best_model = build_model(
    input_dim=input_dim,
    layer_neurons=best_params["layers"],
    lr=best_params["lr"],
    activation=best_params["activation"]
)

best_model.fit(
    X,
    y,
    epochs=best_params["epochs"],
    batch_size=128,
    verbose=0
)

# =========================
# FINAL METRICS
# =========================
y_pred = np.argmax(
    best_model.predict(X, verbose=0),
    axis=1
)

train_acc_final = accuracy_score(
    y,
    y_pred
)

# =========================
# CONFUSION MATRIX
# =========================
cm = confusion_matrix(y, y_pred)

cm_df = pd.DataFrame(cm)
cm_df.to_csv(
    "confusion_matrix_best_model.csv",
    index=False
)

with open(
    "confusion_matrix_best_model.json",
    "w",
    encoding="utf-8"
) as f:
    json.dump(cm.tolist(), f, indent=4)

plt.figure(figsize=(6, 5))
sns.heatmap(cm, annot=True, fmt="d")
plt.title("Confusion Matrix - Best Model")
plt.xlabel("Predicted")
plt.ylabel("True")
plt.tight_layout()
plt.savefig("confusion_matrix_best_model.png")
plt.close()

# =========================
# EXTRACT WEIGHTS
# =========================
weights = best_model.get_weights()

layer_matrices = []

for i in range(0, len(weights), 2):

    layer_matrices.append({
        "W": weights[i].tolist(),
        "b": weights[i + 1].tolist()
    })

# =========================
# EXPORT FULL MODEL
# =========================
export = {
    "architecture": {
        "input_dim": input_dim,
        "layers": best_params["layers"],
        "activation": best_params["activation"],
        "learning_rate": best_params["lr"],
        "epochs": best_params["epochs"]
    },
    "metrics": {
        "cv_best_test_accuracy": float(best_score),
        "cv_mean_train_accuracy": float(
            np.mean([r["train_acc"] for r in results])
        ),
        "cv_mean_test_accuracy": float(
            np.mean([r["test_acc"] for r in results])
        ),
        "final_train_accuracy_full_data": float(
            train_acc_final
        )
    },
    "weights": layer_matrices,
    "label_encoder_classes": le.classes_.tolist()
}

with open(
    "best_model_full_export.json",
    "w",
    encoding="utf-8"
) as f:
    json.dump(export, f, indent=4)

print("\n✅ TODO GUARDADO:")
print("- best_model_full_export.json")
print("- kfold_results.csv")
print("- confusion_matrix_best_model.csv")
print("- confusion_matrix_best_model.json")
print("- confusion_matrix_best_model.png")