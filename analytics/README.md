# Bookstore customer segmentation (Python)

K-Means pipeline with adapted **RFM**, cart abandonment, and **genre profile** features.

## Setup

```bash
pip install -r analytics/requirements.txt
```

## Run demo (mock data)

```bash
python -m analytics.customer_segmentation.pipeline
```

or

```bash
python -m analytics.customer_segmentation.demo
```

## Modular API

```python
from analytics.customer_segmentation.pipeline import (
    generate_mock_customer_data,
    preprocess_data,
    find_optimal_k,
    train_kmeans,
    evaluate_clusters,
    run_segmentation_pipeline,
)

mock = generate_mock_customer_data(n_users=200)
prep = preprocess_data(mock)
elbow = find_optimal_k(prep.features_scaled, k_range=range(2, 11))
km = train_kmeans(prep.features_scaled, k=elbow.optimal_k)
score = evaluate_clusters(prep.features_scaled, km.labels)
print('Silhouette:', score)
```

## Integration with the admin API (Node.js)

The Express server calls this pipeline via:

```text
GET /api/admin/analytics/clustering?autoK=1&periodDays=365&plotElbow=1
```

Implementation: `server/customerSegmentation.js` → `python -m analytics.customer_segmentation.api_runner` (JSON stdin/stdout).

Admin UI: **Кластеризація покупців** (`/admin/cluster-analysis`).

## Plugging real data

Export from Firestore / logs into three tables (or one aggregated CSV per user):

| Table / columns | Purpose |
|-----------------|--------|
| `orders` | `user_id`, `order_id`, `order_date`, `amount`, `genre`, `quantity` |
| `cart_events` | `user_id`, `event_date`, `purchased` (0/1) |
| `logins` | `user_id`, `login_date` |

Pass a dict to `preprocess_data()` or build a DataFrame with columns:

`recency_days`, `frequency_orders`, `monetary_ltv`, `monetary_aov`, `cart_abandonment_rate`, `pct_fiction`, `pct_educational`, `pct_children` (жанр «Програмування» / IT входить до навчальної).

## Feature vector (per user)

1. **Recency** — days since last order or login  
2. **Frequency** — distinct orders in the analysis window  
3. **Monetary** — LTV (sum of amounts), AOV (LTV / frequency)  
4. **Cart abandonment** — 1 − (purchased cart events / all cart events)  
5. **Genre profile** — share of units in fiction / educational / IT / children  

All features are scaled with `MinMaxScaler` to **[0, 1]** before clustering.
