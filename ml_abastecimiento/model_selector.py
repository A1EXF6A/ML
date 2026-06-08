from model_utils import check_rule

def validate_configs(X, param_sets, input_dim, build_model):
    """
    Filtra configuraciones que cumplen la regla 10×params ≤ samples
    SOLO UNA VEZ por configuración
    """

    valid_configs = []

    n_samples = len(X)

    for p in param_sets:

        # construir modelo temporal para contar parámetros
        model = build_model(
            input_dim=input_dim,
            layer_neurons=p["layers"],
            lr=p["lr"],
            activation=p["activation"]
        )

        n_params = model.count_params()

        if check_rule(n_params, n_samples):
            valid_configs.append(p)
        else:
            print(f"CONFIG SKIP (regla 10×params): {p}")

    return valid_configs