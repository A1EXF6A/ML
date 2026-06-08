from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Dense, Input
from tensorflow.keras.optimizers import Adam
from tensorflow.keras.initializers import RandomNormal
from tensorflow.keras.constraints import MinMaxNorm

def build_model(input_dim, layer_neurons, lr, activation):

    weight_init = RandomNormal(mean=0.0, stddev=0.05)

    # opcional si quieres limitar pesos
    weight_constraint = MinMaxNorm(min_value=-1, max_value=1)

    model = Sequential()

    model.add(Input(shape=(input_dim,)))

    model.add(Dense(
        layer_neurons[0],
        activation=activation,
        kernel_initializer=weight_init,
        kernel_constraint=weight_constraint
    ))

    for n in layer_neurons[1:]:
        model.add(Dense(
            n,
            activation=activation,
            kernel_initializer=weight_init,
            kernel_constraint=weight_constraint
        ))

    model.add(Dense(
        3,
        activation="softmax",
        kernel_initializer=weight_init,
        kernel_constraint=weight_constraint
    ))

    model.compile(
        optimizer=Adam(learning_rate=lr),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"]
    )

    return model