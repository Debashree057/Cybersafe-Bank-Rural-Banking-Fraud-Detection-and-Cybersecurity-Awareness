# Cybersafe Bank: Rural Banking Fraud Detection & Cybersecurity Awareness
![Cybersecurity](https://img.shields.io/badge/Cybersecurity-blue?style=for-the-badge)
![Fraud Detection](https://img.shields.io/badge/Fraud%20Detection-darkgreen?style=for-the-badge)
![Machine Learning](https://img.shields.io/badge/machine%20learning-grey?style=for-the-badge)
![Random Forest](https://img.shields.io/badge/random%20forest-orange?style=for-the-badge)
![Python](https://img.shields.io/badge/python-red?style=for-the-badge)
![flask](https://img.shields.io/badge/flask-purple?style=for-the-badge)
![Banking Security](https://img.shields.io/badge/Banking%20Security-gray?style=for-the-badge)
![HTML & CSS](https://img.shields.io/badge/HTML%20&%20CSS-teal?style=for-the-badge)
![Visual Studio Code](https://img.shields.io/badge/Visual%20Studio%20Code-yellow?style=for-the-badge)
 
A hybrid cybersecurity and machine learning-based banking security platform designed to demonstrate suspicious transaction detection while promoting digital banking awareness among rural users.

## Overview

**Cybersafe Bank** is an academic project developed to explore how cybersecurity awareness and intelligent fraud detection can work together to improve digital banking security.

The platform combines rule-based transaction monitoring with a **Random Forest classification model** to assess potentially fraudulent banking activities. It also incorporates educational modules that help users understand common digital banking threats, including phishing, OTP fraud, identity theft and social engineering.

The project follows a hybrid approach that combines predefined security rules with machine learning-based fraud prediction, providing transaction risk classifications and explanatory feedback.

![Dashboard](screenshots/4.png)
![Awareness Page](screenshots/7.png)
![Fraud Detection Module](screenshots/11.png)

## Objectives

- Develop a beginner-friendly rural banking cybersecurity awareness platform.
- Demonstrate machine learning-based banking fraud detection.
- Identify suspicious transaction patterns using behavioural indicators.
- Implement rule-based risk assessment alongside ML predictions.
- Simulate OTP-based transaction verification.
- Provide phishing awareness and digital banking safety education.
- Present suspicious transaction information through a fraud monitoring dashboard.

## Key Features

### 1. User Authentication
- User registration and login interface.
- Simulated banking account access.
- Basic session management.

### 2. Transaction Monitoring
- Simulated banking transactions.
- Monitoring of transaction amounts and behavioural indicators.
- Preliminary rule-based security checks.

### 3. Hybrid Fraud Detection
- Random Forest-based fraud prediction.
- Rule-based transaction risk assessment.
- Combined machine learning and rule-based scoring.
- Low, Medium and High risk classification.
- Human-readable explanations for flagged transactions.

### 4. OTP Verification Simulation
- Simulated OTP-based transaction verification.
- Demonstration of an additional authentication layer.

### 5. Cybersecurity Awareness
- Phishing and OTP fraud awareness.
- Password and online banking safety guidance.
- Educational content about common digital threats.

### 6. Cyber Safety Quiz
- Interactive cybersecurity awareness questions.
- Basic assessment of users' understanding of digital banking safety.

## Technical Architecture

The application follows a layered architecture consisting of:

1. **Frontend Layer:** HTML, CSS and JavaScript for user interaction.
2. **Backend Layer:** Python Flask for server-side processing and API handling.
3. **Machine Learning Layer:** Scikit-learn Random Forest classifier for fraud prediction.
4. **Fraud Detection Layer:** Rule-based checks combined with ML-generated fraud probability.
5. **Data Storage:** Browser Local Storage for session and transaction storage.

### Hybrid Fraud Scoring

The proposed framework combines two assessment mechanisms:

| Component | Weight |
|---|---:|
| Machine Learning Fraud Probability | 60% |
| Rule-Based Risk Score | 40% |

The final assessment is mapped into three risk categories:

- **Low Risk:** Transaction considered relatively safe.
- **Medium Risk:** Transaction requires additional attention.
- **High Risk:** Transaction identified as potentially fraudulent.

Critical rule violations can also trigger a high-risk classification through the hard-flag mechanism.

## Machine Learning Implementation

The project uses a **Random Forest Classifier** trained on a generated synthetic banking transaction dataset.

**Dataset characteristics:**
- 1,200 synthetic transaction records.
- 80% training data.
- 20% testing data.
- Binary classification:
  - `0` – Legitimate transaction
  - `1` – Fraudulent transaction

**Input features:**
- Transaction amount
- Transaction frequency
- OTP failures
- Login attempts
- Device changes
- Unusual transaction hours

The Random Forest model uses 120 decision trees and generates probability-based fraud predictions.

**Evaluation metrics:**
- Accuracy
- Precision
- Recall
- Confusion Matrix
- Hybrid Risk Score

The project report records approximately **72% classification accuracy** on the validation dataset.

*Note: This result is based on synthetic data and should not be interpreted as validated performance on real-world banking transactions.*

## Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Frontend structure |
| CSS3 | Styling and responsive interface |
| JavaScript | Client-side functionality |
| Python | Backend and ML implementation |
| Flask | Backend API |
| Scikit-learn | Random Forest classification |
| Pandas | Dataset processing |
| Joblib | Model serialization and loading |
| Local Storage | Browser-side session and transaction storage |
| Git | Version control |

## Project Screenshots

Application interface and dashboard screenshots can be found in the [`screenshots/`](screenshots/) directory.

Suggested screenshots:
- Login and registration interface
- Banking dashboard
- Simulated transaction interface
- Fraud monitoring dashboard
- Cybersecurity awareness section
- Cyber safety quiz

## Project Scope and Limitations

This project is an educational prototype developed in a controlled local environment.

**Current limitations:**
- Uses synthetic banking transaction data rather than real banking datasets.
- Does not connect to real banking APIs or financial services.
- OTP verification is simulated and does not use actual SMS or email services.
- Uses browser Local Storage rather than a secure database.
- Does not implement production-grade encryption or enterprise authentication.
- Has limited scalability and no cloud deployment.
- Model performance has not been validated against real banking fraud patterns.

The system is intended for educational demonstration and experimentation, not actual financial transaction processing or production banking security.

## Future Enhancements

Potential areas for further development include:

- Integration of secure database storage.
- Stronger authentication and access control mechanisms.
- Improved fraud detection using larger and more representative datasets.
- Advanced model explainability using SHAP or LIME.
- Integration of real-time backend predictions with the monitoring dashboard.
- Enhanced transaction monitoring and anomaly detection.
- Secure cloud deployment and scalability improvements.

## Academic Project Information

| Detail | Information |
|---|---|
| Project | Cybersafe Bank: Rural Banking Fraud Detection and Cybersecurity Awareness |
| Degree | Bachelor of Computer Application (BCA) |
| Institution | Assam down town University |
| Faculty | Faculty of Computer Technology |
| Academic Year | 2025–2026 |
| Project Guide | Mr. Manabjyoti Choudhury |

## Made by -

### Debashree Sinha

**Cybersecurity Learner | Building Strong Foundations in Networking, Linux & Python**

## Disclaimer

This repository contains an academic cybersecurity and machine learning prototype. It is not affiliated with any actual bank or financial institution. All transaction records are synthetic, and all banking and OTP operations are simulated.

The project must not be used to process real financial transactions or sensitive banking information.

---

**Project Category:** Cybersecurity | Financial Fraud Detection | Machine Learning

**Developed as part of the Bachelor of Computer Application academic project, 2025–2026.**3112
