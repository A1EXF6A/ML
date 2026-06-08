import pandas as pd

df = pd.read_csv("kfold_results.csv")

best = df.loc[df["test_acc"].idxmax()]

print("\n==============================")
print("MEJOR MODELO")
print("==============================")

print("Capas:", best["layers"])
print("Learning rate:", best["lr"])
print("Activación:", best["activation"])
print("Épocas:", best["epochs"])
print("Params:", best["n_params"])
print("Samples:", best["n_samples"])
print("Regla OK:", best["rule_ok"])

print("\nACCURACY:")
print("Train:", best["train_acc"])
print("Test:", best["test_acc"])
print("Gap:", best["overfit_gap"])