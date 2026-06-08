import numpy as np
from typing import Dict, Any, List, Tuple
from backend.services.model_registry import model_registry

class Predictor:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(Predictor, cls).__new__(cls)
        return cls._instance

    # Activations
    def _selu(self, x: np.ndarray) -> np.ndarray:
        alpha = 1.6732632423543022874777715951408
        scale = 1.0507009873554804934193349852946
        return scale * np.where(x > 0, x, alpha * (np.exp(np.clip(x, -20, 20)) - 1))

    def _tanh(self, x: np.ndarray) -> np.ndarray:
        return np.tanh(x)

    def _relu(self, x: np.ndarray) -> np.ndarray:
        return np.maximum(0, x)

    def _elu(self, x: np.ndarray) -> np.ndarray:
        return np.where(x > 0, x, np.exp(np.clip(x, -20, 20)) - 1)

    def _softmax(self, x: np.ndarray) -> np.ndarray:
        # Shift input to prevent overflow
        shifted = x - np.max(x, axis=-1, keepdims=True)
        exps = np.exp(shifted)
        return exps / np.sum(exps, axis=-1, keepdims=True)

    def _apply_activation(self, x: np.ndarray, name: str) -> np.ndarray:
        name = name.lower()
        if name == "selu":
            return self._selu(x)
        elif name == "tanh":
            return self._tanh(x)
        elif name == "relu":
            return self._relu(x)
        elif name == "elu":
            return self._elu(x)
        else:
            raise ValueError(f"Unsupported activation function: {name}")

    def predict_probs(self, model_key: str, X_input: np.ndarray) -> np.ndarray:
        """Executes feedforward pass in NumPy.
        
        Args:
            model_key: Key identifier of the model
            X_input: 1D numpy array of preprocessed features (shape: (input_dim,))
            
        Returns:
            1D numpy array of probabilities for each class
        """
        model = model_registry.get_model(model_key)
        if not model:
            raise ValueError(f"Model not found in registry: {model_key}")
            
        weights_data = model["weights"]
        arch = model["architecture"]
        hidden_activation = arch.get("activation", "relu")
        
        # Reshape input to 2D row vector
        current_activation = X_input.reshape(1, -1)
        
        # Iterate over layers (each layer has W and b)
        num_layers = len(weights_data)
        for idx, layer in enumerate(weights_data):
            W = np.array(layer["W"], dtype=np.float32)
            b = np.array(layer["b"], dtype=np.float32)
            
            # Compute raw layer output Z = X * W + b
            Z = np.dot(current_activation, W) + b
            
            # Apply activation
            if idx == num_layers - 1:
                # Output layer always uses softmax for categorical classification
                current_activation = self._softmax(Z)
            else:
                current_activation = self._apply_activation(Z, hidden_activation)
                
        # Return 1D array of class probabilities
        return current_activation[0]

    def predict(self, model_key: str, X_input: np.ndarray) -> Tuple[str, Dict[str, float]]:
        """Predicts class and probabilities.
        
        Returns:
            predicted_class_name, {class_name: probability, ...}
        """
        model = model_registry.get_model(model_key)
        classes = model["classes"]
        
        # Compute probabilities
        probs = self.predict_probs(model_key, X_input)
        
        # Find index of max probability
        max_idx = int(np.argmax(probs))
        predicted_class = str(classes[max_idx])
        
        # Build probability mapping dictionary
        prob_dict = {
            str(classes[i]): float(probs[i])
            for i in range(len(classes))
        }
        
        return predicted_class, prob_dict

# Global instance
predictor = Predictor()
