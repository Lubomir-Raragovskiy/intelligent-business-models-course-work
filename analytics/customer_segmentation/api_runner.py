"""
JSON stdin/stdout entrypoint for the Express analytics API.

Input (JSON object):
  orders, cart_events, logins — lists of records (see server/customerSegmentation.js)
  options: { k, auto_k, k_min, k_max, period_days, reference_date, plot_elbow }

Output (JSON object): clustering result for the admin UI.
"""

from __future__ import annotations

import base64
import io
import json
import sys
from datetime import datetime
from typing import Any, Optional

import pandas as pd

from .pipeline import (
    FEATURE_COLUMNS,
    evaluate_clusters,
    find_optimal_k,
    preprocess_data,
    train_kmeans,
)

FEATURE_DESCRIPTIONS = [
    'Recency: дні з останнього замовлення або активності',
    'Frequency: кількість замовлень за період',
    'Monetary LTV: сумарні витрати (₴)',
    'Monetary AOV: середній чек (₴)',
    'Cart abandonment: частка кошиків без покупки',
    'Частка покупок: художня література',
    'Частка покупок: навчальна (включно з IT / програмування)',
    'Частка покупок: дитяча',
]


def _parse_reference_date(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    return datetime.fromisoformat(value.replace('Z', '+00:00')).replace(tzinfo=None)


def _records_to_df(name: str, records: list[dict[str, Any]]) -> pd.DataFrame:
    if not records:
        return pd.DataFrame()
    df = pd.DataFrame(records)
    if name == 'orders' and 'order_date' in df.columns:
        df['order_date'] = pd.to_datetime(df['order_date'], utc=True).dt.tz_localize(None)
    if name == 'cart_events' and 'event_date' in df.columns:
        df['event_date'] = pd.to_datetime(df['event_date'], utc=True).dt.tz_localize(None)
    if name == 'logins' and 'login_date' in df.columns:
        df['login_date'] = pd.to_datetime(df['login_date'], utc=True).dt.tz_localize(None)
    return df


def _elbow_plot_base64(k_values: list[int], wcss: list[float], optimal_k: int) -> Optional[str]:
    try:
        import matplotlib.pyplot as plt

        fig, ax = plt.subplots(figsize=(7, 4))
        ax.plot(k_values, wcss, marker='o', linewidth=2)
        ax.axvline(optimal_k, color='crimson', linestyle='--', label=f'k={optimal_k}')
        ax.set_xlabel('k')
        ax.set_ylabel('WCSS')
        ax.set_title('Elbow Method')
        ax.grid(True, alpha=0.3)
        ax.legend()
        buf = io.BytesIO()
        fig.tight_layout()
        fig.savefig(buf, format='png', dpi=110)
        plt.close(fig)
        return base64.b64encode(buf.getvalue()).decode('ascii')
    except Exception:
        return None


def run_from_payload(payload: dict[str, Any]) -> dict[str, Any]:
    options = payload.get('options') or {}
    user_emails = payload.get('userEmails') or {}

    data = {
        'orders': _records_to_df('orders', payload.get('orders') or []),
        'cart_events': _records_to_df('cart_events', payload.get('cart_events') or []),
        'logins': _records_to_df('logins', payload.get('logins') or []),
    }

    ref = _parse_reference_date(options.get('reference_date'))
    period_days = int(options.get('period_days') or 365)
    auto_k = bool(options.get('auto_k', True))
    k_min = int(options.get('k_min') or 2)
    k_max = int(options.get('k_max') or 10)
    plot_elbow = bool(options.get('plot_elbow', False))
    k_override = options.get('k')

    prep = preprocess_data(data, reference_date=ref, period_days=period_days)
    X = prep.features_scaled
    n_users = len(X)

    if n_users < 3:
        return {
            'engine': 'python',
            'message': 'Недостатньо користувачів для k-means (потрібно щонайменше 3 унікальних userId).',
            'featureNames': FEATURE_COLUMNS,
            'featureDescriptions': FEATURE_DESCRIPTIONS,
            'k': 0,
            'customers': [],
            'centroids': [],
            'orderCount': int(payload.get('orderCount') or 0),
        }

    k_range = range(max(2, k_min), min(k_max, n_users - 1) + 1)
    if len(list(k_range)) < 1:
        k_range = range(2, min(k_max, n_users))

    elbow = find_optimal_k(X, k_range=k_range, plot=False)
    chosen_k = int(k_override) if k_override not in (None, '', 0) and not auto_k else elbow.optimal_k
    chosen_k = max(2, min(chosen_k, n_users - 1))
    km = train_kmeans(X, chosen_k)

    try:
        silhouette = evaluate_clusters(X, km.labels)
    except ValueError:
        silhouette = None

    labeled = prep.features_raw.copy()
    labeled['cluster'] = km.labels

    customers = []
    for _, row in labeled.iterrows():
        uid = str(row['user_id'])
        customers.append(
            {
                'userId': uid,
                'userEmail': user_emails.get(uid) or '',
                'clusterId': int(row['cluster']),
                'recencyDays': float(row['recency_days']),
                'frequencyOrders': float(row['frequency_orders']),
                'monetaryLtv': float(row['monetary_ltv']),
                'monetaryAov': float(row['monetary_aov']),
                'cartAbandonmentRate': float(row['cart_abandonment_rate']),
                'pctFiction': float(row['pct_fiction']),
                'pctEducational': float(row['pct_educational']),
                'pctChildren': float(row['pct_children']),
            }
        )

    centroids = []
    for cluster_id in range(chosen_k):
        mask = labeled['cluster'] == cluster_id
        subset = labeled.loc[mask]
        centroids.append(
            {
                'clusterId': cluster_id,
                'customerCount': int(mask.sum()),
                'normalizedCentroid': km.model.cluster_centers_[cluster_id].tolist(),
                'rawMeans': {col: float(subset[col].mean()) for col in FEATURE_COLUMNS},
            }
        )

    elbow_b64 = None
    if plot_elbow:
        elbow_b64 = _elbow_plot_base64(elbow.k_values, elbow.wcss, elbow.optimal_k)

    return {
        'engine': 'python',
        'featureNames': FEATURE_COLUMNS,
        'featureDescriptions': FEATURE_DESCRIPTIONS,
        'k': chosen_k,
        'optimalKElbow': elbow.optimal_k,
        'silhouetteScore': silhouette,
        'elbow': {
            'kValues': elbow.k_values,
            'wcss': elbow.wcss,
            'plotPngBase64': elbow_b64,
        },
        'customers': customers,
        'centroids': centroids,
        'orderCount': int(payload.get('orderCount') or 0),
        'userCount': n_users,
        'converged': True,
        'iterations': int(getattr(km.model, 'n_iter_', 0)),
    }


def main() -> None:
    try:
        raw = sys.stdin.buffer.read().decode('utf-8-sig')
        payload = json.loads(raw) if raw.strip() else {}
        result = run_from_payload(payload)
        json.dump(result, sys.stdout, ensure_ascii=False)
    except Exception as exc:
        json.dump({'error': str(exc), 'engine': 'python'}, sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
