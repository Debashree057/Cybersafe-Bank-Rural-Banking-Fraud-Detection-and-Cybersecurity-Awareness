"""
train_model.py
--------------
Beginner-friendly training script.

What this script does:
1) Generates a synthetic fraud dataset (CSV)
2) Trains a RandomForestClassifier
3) Saves the trained model to fraud_model.pkl
"""

from pathlib import Path
import random

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split


# File paths inside backend folder
BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "fraud_dataset.csv"
MODEL_PATH = BASE_DIR / "fraud_model.pkl"


def generate_synthetic_dataset(num_rows=1000):
    """
    Create synthetic banking transaction data.

    Fields:
    - transaction_amount
    - transaction_frequency
    - otp_failures
    - login_attempts
    - device_change
    - unusual_hour
    - fraud_label
    """
    rows = []

    for _ in range(num_rows):
        # Generate random values for each feature.
        transaction_amount = random.randint(100, 50000)
        transaction_frequency = random.randint(1, 8)
        otp_failures = random.randint(0, 4)
        login_attempts = random.randint(1, 5)
        device_change = random.randint(0, 1)
        unusual_hour = random.randint(0, 1)

        # Simple fraud score logic to create a label.
        # This is synthetic data, so we build labels using rules + randomness.
        fraud_points = 0
        if transaction_amount > 10000:
            fraud_points += 2
        if transaction_frequency >= 4:
            fraud_points += 2
        if otp_failures >= 2:
            fraud_points += 2
        if login_attempts >= 3:
            fraud_points += 1
        if device_change == 1:
            fraud_points += 1
        if unusual_hour == 1:
            fraud_points += 1

        # Convert points into label with a little noise.
        # Higher points -> higher chance of fraud.
        fraud_probability = min(0.05 + (fraud_points * 0.12), 0.95)
        fraud_label = 1 if random.random() < fraud_probability else 0

        rows.append(
            {
                "transaction_amount": transaction_amount,
                "transaction_frequency": transaction_frequency,
                "otp_failures": otp_failures,
                "login_attempts": login_attempts,
                "device_change": device_change,
                "unusual_hour": unusual_hour,
                "fraud_label": fraud_label,
            }
        )

    return pd.DataFrame(rows)


def main():
    # Optional: fixed seed for repeatable results.
    random.seed(42)

    print("Generating synthetic dataset...")
    df = generate_synthetic_dataset(num_rows=1200)
    df.to_csv(DATASET_PATH, index=False)
    print(f"Dataset saved to: {DATASET_PATH}")

    # Input features used by the ML model.
    feature_cols = [
        "transaction_amount",
        "transaction_frequency",
        "otp_failures",
        "login_attempts",
        "device_change",
        "unusual_hour",
    ]

    X = df[feature_cols]
    y = df["fraud_label"]

    # Split data into training and test parts.
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    print("Training RandomForestClassifier...")
    model = RandomForestClassifier(
        n_estimators=120, random_state=42, class_weight="balanced"
    )
    model.fit(X_train, y_train)

    # Basic evaluation output for project report/demo.
    y_pred = model.predict(X_test)
    print("Model accuracy:", round(accuracy_score(y_test, y_pred), 4))
    print("Classification report:")
    print(classification_report(y_test, y_pred))

    # Save trained model.
    joblib.dump(model, MODEL_PATH)
    print(f"Model saved to: {MODEL_PATH}")


if __name__ == "__main__":
    main()
