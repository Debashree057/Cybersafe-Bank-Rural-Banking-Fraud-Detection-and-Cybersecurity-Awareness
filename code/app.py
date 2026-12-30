"""
app.py
------
Simple Flask backend for fraud prediction.

Endpoint:
- POST /predict-fraud

This API combines:
1) Rule-based fraud logic (rules.py)
2) ML prediction (RandomForest model from fraud_model.pkl)
"""

from pathlib import Path

import joblib
import pandas as pd
from flask import Flask, jsonify, request

from rules import evaluate_rules


app = Flask(__name__)


# Allow frontend (different port or file origin) to call this API via fetch().
@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response


@app.route("/predict-fraud", methods=["OPTIONS"])
def predict_fraud_options():
    return "", 204


# Load model from backend folder.
BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "fraud_model.pkl"

model = None
if MODEL_PATH.exists():
    model = joblib.load(MODEL_PATH)


REQUIRED_FIELDS = [
    "transaction_amount",
    "transaction_frequency",
    "otp_failures",
    "login_attempts",
    "device_change",
    "unusual_hour",
]


def validate_payload(data):
    """Basic request validation for beginner-friendly safety."""
    if not isinstance(data, dict):
        return False, "Request body must be a JSON object."

    missing = [field for field in REQUIRED_FIELDS if field not in data]
    if missing:
        return False, f"Missing required fields: {', '.join(missing)}"

    try:
        # Type checks / conversions
        float(data["transaction_amount"])
        int(data["transaction_frequency"])
        int(data["otp_failures"])
        int(data["login_attempts"])
        int(data["device_change"])
        int(data["unusual_hour"])
    except (TypeError, ValueError):
        return False, "One or more fields contain invalid numeric values."

    return True, None


def get_risk_level(score):
    """Convert probability score to a simple risk level label."""
    if score >= 0.75:
        return "High"
    if score >= 0.45:
        return "Medium"
    return "Low"


@app.route("/")
def home():
    return "Fraud Detection Backend Running"


@app.route("/predict-fraud", methods=["POST"])
def predict_fraud():
    # Check if model is available.
    if model is None:
        return jsonify(
            {
                "error": "Model file not found. Please run train_model.py first.",
            }
        ), 500

    data = request.get_json(silent=True)
    is_valid, error_message = validate_payload(data)
    if not is_valid:
        return jsonify({"error": error_message}), 400

    # Build clean numeric feature dictionary.
    features = {
        "transaction_amount": float(data["transaction_amount"]),
        "transaction_frequency": int(data["transaction_frequency"]),
        "otp_failures": int(data["otp_failures"]),
        "login_attempts": int(data["login_attempts"]),
        "device_change": int(data["device_change"]),
        "unusual_hour": int(data["unusual_hour"]),
    }

    # 1) Rule-based score and reasons
    rule_result = evaluate_rules(features)
    rule_score = rule_result["rule_score"]
    rule_reasons = rule_result["reasons"]
    hard_flag = rule_result["hard_flag"]

    # 2) ML probability from RandomForest model
    input_df = pd.DataFrame([features], columns=REQUIRED_FIELDS)
    ml_probability = float(model.predict_proba(input_df)[0][1])

    # 3) Combine rule and ML output (simple weighted average)
    #    We give ML a little higher weight, but keep rules important.
    combined_probability = (0.6 * ml_probability) + (0.4 * rule_score)

    # If strict rule triggered, raise minimum risk floor.
    if hard_flag:
        combined_probability = max(combined_probability, 0.75)

    risk_level = get_risk_level(combined_probability)

    # Final reasons: include rule reasons and ML interpretation.
    reasons = list(rule_reasons)
    if ml_probability >= 0.7:
        reasons.append("ML model predicts strong fraud pattern.")
    elif ml_probability >= 0.45:
        reasons.append("ML model predicts moderate fraud risk.")
    else:
        reasons.append("ML model predicts low fraud pattern.")

    # If no rule reason existed, add at least one generic explanation.
    if not rule_reasons:
        reasons.insert(0, "No strong rule-based red flags detected.")

    return jsonify(
        {
            "fraud_probability": round(combined_probability, 4),
            "risk_level": risk_level,
            "reasons": reasons,
            "ml_probability": round(ml_probability, 4),
            "rule_score": round(rule_score, 4),
        }
    )


if __name__ == "__main__":
    # Run Flask development server.
    app.run(host="0.0.0.0", port=5000, debug=True)
