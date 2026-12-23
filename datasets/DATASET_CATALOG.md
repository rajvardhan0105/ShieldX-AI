# ShieldX AI — Verified Dataset Catalog & Licensing Provenance

This document records the source quality, license terms, label definitions, and deduplication safeguards for every dataset used by ShieldX AI's machine learning pipeline.

## Critical Label Distinction Policy
**ShieldX AI never equates general spam with phishing.**
- Promotional or unsolicited bulk SMS (`spam` in UCI SMS Spam Collection) overlaps lexically with credential/financial phishing (`smishing`), but includes benign marketing spam that is not credential theft.
- Therefore, ShieldX AI trains its primary **Phishing & Smishing Message Detector** on explicitly labeled phishing/smishing vs. benign datasets (`phishing_combined/texts.json` + deduplicated cross-checks), and benchmarks separately on the **UCI SMS Spam Collection** (`ham` vs `spam`), reporting both evaluation suites independently in `trained_models/training_metrics.json`.

---

## 1. UCI SMS Spam Collection v.1
- **Local Path**: `datasets/uci_sms_spam/SMSSpamCollection`
- **Source**: UCI Machine Learning Repository (ID 228) — Almeida, T.A., Gómez Hidalgo, J.M., Yamakami, A. (ACM DocEng 2011).
- **License**: Free for research/educational use per dataset `readme` (copyright held by authors; citation requested).
- **Raw Records**: 5,572 English SMS messages (`4,825 ham`, `747 spam`).
- **Deduplicated Unique Texts**: 5,157 messages.
- **Label Definition**:
  - `ham`: Legitimate personal/everyday SMS messages.
  - `spam`: Unsolicited commercial/promotional/prize SMS (note: contains both commercial spam and smishing-style lures).

## 2. Phishing Email Dataset
- **Local Path**: `datasets/phishing_email/Phishing_Email.csv`
- **Source**: Hugging Face (`zefang-liu/phishing-email-dataset`), mirror of Kaggle Phishing Email Detection dataset.
- **License**: **GNU Lesser General Public License 3.0 (`lgpl-3.0`)**.
- **Raw Records**: 18,650 emails (`11,322 Safe Email`, `7,328 Phishing Email`), 16 null texts dropped before deduplication.
- **Deduplicated Unique Texts**: 17,523 emails.
- **Overlap Note**: 17,520 of these unique emails are already incorporated into `datasets/phishing_combined/texts.json`. ShieldX AI deduplicates across normalized text before creating `train/validation/test` splits to guarantee zero data leakage.

## 3. Combined Phishing Text & URL Corpus
- **Local Paths**:
  - `datasets/phishing_combined/texts.json`
  - `datasets/phishing_combined/urls.json`
- **Source**: Hugging Face (`ealvaradob/phishing-dataset`) compiling Kaggle Phishing Emails, Mendeley SMS Phishing/Smishing/Ham (`f45bkkt8pr`), Kaggle Phishing & Legitimate URLs, and Ebbu2017/PhishTank/OpenPhish references.
- **License**: **Apache License 2.0 (`apache-2.0`)**.
- **Text Records (`texts.json`)**: 20,137 rows (`12,465 benign [0]`, `7,672 phishing [1]`; 20,008 unique after whitespace/case normalization).
- **URL Records (`urls.json`)**: 835,697 rows (`444,933 benign [0]`, `390,764 phishing [1]`; 821,402 unique after deduplication).
- **Label Definition**:
  - `0`: Benign email, ham SMS, or legitimate website URL.
  - `1`: Phishing email, smishing message, or phishing URL.

---

## Data Hygiene & Leakage Prevention
1. Drop null, empty, and non-string entries.
2. Normalize whitespace and lowercase text solely for exact-duplicate detection (`dedup_key`).
3. Keep only unique `dedup_key` records prior to stratified splitting (`70% train`, `15% validation`, `15% holdout test`).
4. Cross-check UCI SMS Spam evaluation exclusively after removing any overlapping texts from training if cross-evaluated, or report UCI SMS Spam as an independent benchmark trained strictly on UCI splits.
