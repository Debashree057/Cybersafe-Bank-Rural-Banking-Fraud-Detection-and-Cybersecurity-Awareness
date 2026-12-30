"""
rules.py
--------
Simple rule-based fraud checks.

This file keeps rule logic separate so it is easy to understand and reuse.
"""


def evaluate_rules(features):
    """
    Evaluate simple fraud rules and return:
    - rule_score: number between 0 and 1
    - hard_flag: True if any strict suspicious condition is met
    - reasons: list of human-readable reasons

    Expected input dictionary keys:
    transaction_amount, transaction_frequency, otp_failures,
    login_attempts, device_change, unusual_hour
    """
    reasons = []
    score = 0.0
    hard_flag = False

    transaction_amount = float(features["transaction_amount"])
    transaction_frequency = int(features["transaction_frequency"])
    otp_failures = int(features["otp_failures"])
    login_attempts = int(features["login_attempts"])
    device_change = int(features["device_change"])
    unusual_hour = int(features["unusual_hour"])

    # Rule 1: Very high amount can be suspicious.
    if transaction_amount > 10000:
        reasons.append("Amount is above safe threshold (10000).")
        score += 0.25
        hard_flag = True

    # Rule 2: Many transactions in short time is suspicious behavior.
    if transaction_frequency >= 4:
        reasons.append("High transaction frequency detected.")
        score += 0.2
        hard_flag = True

    # Rule 3: Multiple OTP failures may indicate unauthorized access.
    if otp_failures >= 2:
        reasons.append("Multiple OTP failures detected.")
        score += 0.2

    # Rule 4: Too many login attempts is risky.
    if login_attempts >= 3:
        reasons.append("Multiple login attempts detected.")
        score += 0.15

    # Rule 5: Device change can be risky.
    if device_change == 1:
        reasons.append("Login from a new or changed device.")
        score += 0.1

    # Rule 6: Unusual transaction hour can increase risk.
    if unusual_hour == 1:
        reasons.append("Transaction happened at unusual time.")
        score += 0.1

    # Keep score between 0 and 1.
    score = min(score, 1.0)

    return {
        "rule_score": score,
        "hard_flag": hard_flag,
        "reasons": reasons,
    }
