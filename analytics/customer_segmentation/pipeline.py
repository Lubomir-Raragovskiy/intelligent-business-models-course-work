"""
Customer segmentation pipeline (adapted RFM + behavioral + genre profile).

Modules:
  - Feature engineering per user
  - Min-Max scaling to [0, 1]
  - Elbow method for optimal k
  - K-Means clustering
  - Silhouette evaluation
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from typing import Iterable, Optional, Sequence, Tuple, Union

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import MinMaxScaler

# Canonical genre buckets for the bookstore genre profile vector.
GENRE_COLUMNS = ['pct_fiction', 'pct_educational', 'pct_children']
OTHER_GENRE_KEY = 'other'

FEATURE_COLUMNS = [
    'recency_days',
    'frequency_orders',
    'monetary_ltv',
    'monetary_aov',
    'cart_abandonment_rate',
    *GENRE_COLUMNS,
]


@dataclass
class PreprocessResult:
    """Output of preprocess_data: scaled matrix and metadata."""

    features_scaled: np.ndarray
    features_raw: pd.DataFrame
    user_ids: pd.Series
    scaler: MinMaxScaler
    feature_names: list[str]


@dataclass
class ElbowResult:
    """WCSS curve and suggested optimal k from the elbow heuristic."""

    k_values: list[int]
    wcss: list[float]
    optimal_k: int
    plot_path: Optional[str] = None


@dataclass
class KMeansResult:
    """Fitted K-Means model and cluster assignments."""

    model: KMeans
    labels: np.ndarray
    k: int


@dataclass
class SegmentationReport:
    """End-to-end pipeline summary."""

    optimal_k: int
    elbow: ElbowResult
    kmeans: KMeansResult
    silhouette: float
    labeled_users: pd.DataFrame
    preprocess: PreprocessResult


def _normalize_genre(genre: str) -> str:
    g = (genre or '').strip().lower()
    mapping = {
        'fiction': 'fiction',
        'художня': 'fiction',
        'educational': 'educational',
        'навчальна': 'educational',
        'it': 'educational',
        'програмування': 'educational',
        'tech': 'educational',
        'програмув': 'educational',
        'children': 'children',
        'дитяча': 'children',
    }
    return mapping.get(g, OTHER_GENRE_KEY)


def generate_mock_customer_data(
    n_users: int = 120,
    seed: int = 42,
    reference_date: Optional[datetime] = None,
) -> dict[str, pd.DataFrame]:
    """
    Build synthetic transactional logs for immediate pipeline testing.

    Returns dict with keys:
      - orders: line-level purchases (user_id, order_id, order_date, amount, genre)
      - cart_events: add-to-cart vs purchase flags
      - logins: last activity proxy when no orders exist
    """
    rng = np.random.default_rng(seed)
    ref = reference_date or datetime(2026, 5, 20)
    users = [f'user_{i:04d}' for i in range(n_users)]

    genres_pool = ['fiction', 'educational', 'children', 'other']
    orders_rows = []
    cart_rows = []
    login_rows = []

    for uid in users:
        segment = rng.choice(['loyal', 'casual', 'dormant', 'genre_niche'], p=[0.25, 0.35, 0.25, 0.15])
        n_orders = {'loyal': rng.integers(8, 25), 'casual': rng.integers(1, 6), 'dormant': 0, 'genre_niche': rng.integers(3, 12)}[
            segment
        ]
        if segment == 'dormant':
            n_orders = 0

        last_login_offset = int(rng.integers(1, 90))
        login_rows.append({'user_id': uid, 'login_date': ref - timedelta(days=last_login_offset)})

        genre_weights = {
            'loyal': [0.25, 0.25, 0.25, 0.25],
            'casual': [0.35, 0.3, 0.2, 0.15],
            'dormant': [0.25, 0.25, 0.25, 0.25],
            'genre_niche': [0.05, 0.75, 0.1, 0.1],
        }[segment]
        genre_weights = np.array(genre_weights, dtype=float)
        genre_weights /= genre_weights.sum()

        for o in range(n_orders):
            order_id = f'{uid}_ord_{o}'
            days_ago = int(rng.integers(2, 365))
            order_date = ref - timedelta(days=days_ago)
            n_lines = int(rng.integers(1, 4))
            order_total = 0.0
            for _ in range(n_lines):
                genre = rng.choice(genres_pool, p=genre_weights)
                price = float(rng.uniform(80, 650))
                qty = int(rng.integers(1, 3))
                line_amount = price * qty
                order_total += line_amount
                orders_rows.append(
                    {
                        'user_id': uid,
                        'order_id': order_id,
                        'order_date': order_date,
                        'amount': line_amount,
                        'genre': genre,
                        'quantity': qty,
                    }
                )

            cart_adds = int(rng.integers(1, 6))
            purchased = int(rng.integers(1, min(cart_adds + 1, n_lines + 2)))
            for _ in range(cart_adds):
                cart_rows.append(
                    {
                        'user_id': uid,
                        'event_date': order_date,
                        'purchased': 0,
                    }
                )
            for _ in range(purchased):
                cart_rows.append(
                    {
                        'user_id': uid,
                        'event_date': order_date,
                        'purchased': 1,
                    }
                )

        if n_orders == 0:
            cart_adds = int(rng.integers(2, 10))
            purchased = int(rng.integers(0, max(1, cart_adds // 2)))
            event_date = ref - timedelta(days=int(rng.integers(30, 200)))
            for _ in range(cart_adds):
                cart_rows.append({'user_id': uid, 'event_date': event_date, 'purchased': 0})
            for _ in range(purchased):
                cart_rows.append({'user_id': uid, 'event_date': event_date, 'purchased': 1})

    return {
        'orders': pd.DataFrame(orders_rows),
        'cart_events': pd.DataFrame(cart_rows),
        'logins': pd.DataFrame(login_rows),
    }


def _aggregate_user_features(
    orders: pd.DataFrame,
    cart_events: pd.DataFrame,
    logins: pd.DataFrame,
    reference_date: datetime,
    period_days: int = 365,
) -> pd.DataFrame:
    """Aggregate raw logs into one row per user (adapted RFM + behavior + genres)."""
    period_start = reference_date - timedelta(days=period_days)
    users = pd.unique(
        pd.concat(
            [
                orders['user_id'] if len(orders) else pd.Series(dtype=str),
                cart_events['user_id'] if len(cart_events) else pd.Series(dtype=str),
                logins['user_id'] if len(logins) else pd.Series(dtype=str),
            ],
            ignore_index=True,
        )
    )

    if len(orders):
        orders = orders.copy()
        orders['order_date'] = pd.to_datetime(orders['order_date'])
        orders_period = orders[orders['order_date'] >= period_start]
        order_agg = (
            orders_period.groupby('user_id')
            .agg(
                last_order_date=('order_date', 'max'),
                frequency_orders=('order_id', 'nunique'),
                monetary_ltv=('amount', 'sum'),
            )
            .reset_index()
        )
        order_agg['monetary_aov'] = order_agg['monetary_ltv'] / order_agg['frequency_orders'].clip(lower=1)
    else:
        order_agg = pd.DataFrame(
            columns=['user_id', 'last_order_date', 'frequency_orders', 'monetary_ltv', 'monetary_aov']
        )

    if len(orders):
        genre_lines = orders_period.copy()
        genre_lines['genre_bucket'] = genre_lines['genre'].map(_normalize_genre)
        genre_pivot = (
            genre_lines.groupby(['user_id', 'genre_bucket'])['quantity']
            .sum()
            .unstack(fill_value=0)
        )
        for col in ['fiction', 'educational', 'children', OTHER_GENRE_KEY]:
            if col not in genre_pivot.columns:
                genre_pivot[col] = 0
        genre_totals = genre_pivot.sum(axis=1).replace(0, np.nan)
        genre_profile = genre_pivot.div(genre_totals, axis=0).fillna(0)
        genre_profile = genre_profile.rename(
            columns={
                'fiction': 'pct_fiction',
                'educational': 'pct_educational',
                'children': 'pct_children',
            }
        )
        for col in GENRE_COLUMNS:
            if col not in genre_profile.columns:
                genre_profile[col] = 0.0
        genre_profile = genre_profile[GENRE_COLUMNS].reset_index()
    else:
        genre_profile = pd.DataFrame({'user_id': []})

    if len(cart_events):
        cart = cart_events.copy()
        cart['event_date'] = pd.to_datetime(cart['event_date'])
        cart = cart[cart['event_date'] >= period_start]
        cart_stats = cart.groupby('user_id').agg(
            cart_adds=('purchased', 'count'),
            cart_purchased=('purchased', 'sum'),
        )
        cart_stats['cart_abandonment_rate'] = 1 - (
            cart_stats['cart_purchased'] / cart_stats['cart_adds'].clip(lower=1)
        )
        cart_stats = cart_stats.reset_index()[['user_id', 'cart_abandonment_rate']]
    else:
        cart_stats = pd.DataFrame(columns=['user_id', 'cart_abandonment_rate'])

    if len(logins):
        logins_df = logins.copy()
        logins_df['login_date'] = pd.to_datetime(logins_df['login_date'])
        login_agg = logins_df.groupby('user_id', as_index=False).agg(last_login_date=('login_date', 'max'))
    else:
        login_agg = pd.DataFrame(columns=['user_id', 'last_login_date'])

    base = pd.DataFrame({'user_id': users})
    features = base.merge(order_agg, on='user_id', how='left')
    features = features.merge(genre_profile, on='user_id', how='left')
    features = features.merge(cart_stats, on='user_id', how='left')
    features = features.merge(login_agg, on='user_id', how='left')

    last_activity = features['last_order_date'].fillna(features.get('last_login_date'))
    features['recency_days'] = (reference_date - pd.to_datetime(last_activity)).dt.days
    features['recency_days'] = features['recency_days'].fillna(period_days)

    features['frequency_orders'] = features['frequency_orders'].fillna(0)
    features['monetary_ltv'] = features['monetary_ltv'].fillna(0.0)
    features['monetary_aov'] = features['monetary_aov'].fillna(0.0)
    features['cart_abandonment_rate'] = features['cart_abandonment_rate'].fillna(1.0)
    for col in GENRE_COLUMNS:
        features[col] = features[col].fillna(0.0)

    return features[['user_id', *FEATURE_COLUMNS]]


def preprocess_data(
    data: Union[pd.DataFrame, dict[str, pd.DataFrame]],
    reference_date: Optional[datetime] = None,
    period_days: int = 365,
) -> PreprocessResult:
    """
    Build per-user feature vectors and apply MinMaxScaler to [0, 1].

    Parameters
    ----------
    data : DataFrame or dict
        Either a pre-aggregated DataFrame with FEATURE_COLUMNS, or a dict from
        generate_mock_customer_data() with orders, cart_events, logins.
    """
    ref = reference_date or datetime.utcnow()

    if isinstance(data, dict):
        features_raw = _aggregate_user_features(
            data.get('orders', pd.DataFrame()),
            data.get('cart_events', pd.DataFrame()),
            data.get('logins', pd.DataFrame()),
            reference_date=ref,
            period_days=period_days,
        )
    else:
        df = data.copy()
        if 'user_id' not in df.columns:
            raise ValueError("Aggregated data must include a 'user_id' column.")
        missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
        if missing:
            raise ValueError(f'Missing feature columns: {missing}')
        features_raw = df[['user_id', *FEATURE_COLUMNS]].copy()

    if features_raw.empty:
        raise ValueError('No users available for clustering.')

    user_ids = features_raw['user_id'].astype(str)
    X_raw = features_raw[FEATURE_COLUMNS].astype(float).values

    scaler = MinMaxScaler(feature_range=(0, 1))
    X_scaled = scaler.fit_transform(X_raw)

    return PreprocessResult(
        features_scaled=X_scaled,
        features_raw=features_raw,
        user_ids=user_ids,
        scaler=scaler,
        feature_names=list(FEATURE_COLUMNS),
    )


def _compute_wcss(X: np.ndarray, k: int, random_state: int) -> float:
    model = KMeans(n_clusters=k, random_state=random_state, n_init=10)
    model.fit(X)
    return float(model.inertia_)


def _detect_elbow_k(k_values: Sequence[int], wcss: Sequence[float]) -> int:
    """
    Heuristic elbow: point with maximum distance from the line (k_min, wcss_min) -> (k_max, wcss_max).
    """
    if len(k_values) < 2:
        return k_values[0] if k_values else 2

    x = np.array(k_values, dtype=float)
    y = np.array(wcss, dtype=float)
    x_norm = (x - x.min()) / (x.max() - x.min() + 1e-12)
    y_norm = (y - y.min()) / (y.max() - y.min() + 1e-12)

    x0, y0 = x_norm[0], y_norm[0]
    x1, y1 = x_norm[-1], y_norm[-1]
    denom = np.hypot(y1 - y0, x1 - x0) + 1e-12

    distances = []
    for xi, yi in zip(x_norm, y_norm):
        dist = np.abs((y1 - y0) * xi - (x1 - x0) * yi + x1 * y0 - y1 * x0) / denom
        distances.append(dist)

    elbow_idx = int(np.argmax(distances))
    return int(k_values[elbow_idx])


def find_optimal_k(
    X: np.ndarray,
    k_range: Iterable[int] = range(2, 11),
    random_state: int = 42,
    plot: bool = True,
    plot_path: Optional[Union[str, Path]] = None,
) -> ElbowResult:
    """
    Elbow method: WCSS (inertia) vs k; pick k at the sharpest bend.
    Optionally saves an elbow plot (matplotlib).
    """
    k_list = [k for k in k_range if k >= 2 and k < len(X)]
    if not k_list:
        raise ValueError(f'Need at least 3 samples for elbow search; got n_samples={len(X)}.')

    wcss = [_compute_wcss(X, k, random_state) for k in k_list]
    optimal_k = _detect_elbow_k(k_list, wcss)

    saved_path = None
    if plot:
        import matplotlib.pyplot as plt

        fig, ax = plt.subplots(figsize=(8, 5))
        ax.plot(k_list, wcss, marker='o', linewidth=2, label='WCSS (inertia)')
        ax.axvline(optimal_k, color='crimson', linestyle='--', label=f'Elbow k={optimal_k}')
        ax.set_xlabel('Number of clusters k')
        ax.set_ylabel('Within-Cluster Sum of Squares (WCSS)')
        ax.set_title('Elbow Method — Optimal k for K-Means')
        ax.grid(True, alpha=0.3)
        ax.legend()

        if plot_path is None:
            plot_path = Path(__file__).resolve().parent / 'elbow_plot.png'
        plot_path = Path(plot_path)
        plot_path.parent.mkdir(parents=True, exist_ok=True)
        fig.tight_layout()
        fig.savefig(plot_path, dpi=120)
        plt.close(fig)
        saved_path = str(plot_path)

    return ElbowResult(k_values=k_list, wcss=wcss, optimal_k=optimal_k, plot_path=saved_path)


def train_kmeans(
    X: np.ndarray,
    k: int,
    random_state: int = 42,
) -> KMeansResult:
    """Fit K-Means with k clusters on scaled feature matrix."""
    if k < 2:
        raise ValueError('k must be >= 2 for meaningful segmentation.')
    if k >= len(X):
        raise ValueError(f'k={k} must be smaller than n_samples={len(X)}.')

    model = KMeans(n_clusters=k, random_state=random_state, n_init=10)
    labels = model.fit_predict(X)
    return KMeansResult(model=model, labels=labels, k=k)


def evaluate_clusters(X: np.ndarray, labels: np.ndarray) -> float:
    """
    Average Silhouette Coefficient in [-1, 1]; higher is better separation/cohesion.
    """
    unique_labels = np.unique(labels)
    if len(unique_labels) < 2:
        raise ValueError('Silhouette score requires at least 2 clusters.')

    score = silhouette_score(X, labels, metric='euclidean')
    return float(score)


def run_segmentation_pipeline(
    data: Optional[Union[pd.DataFrame, dict[str, pd.DataFrame]]] = None,
    k_range: Iterable[int] = range(2, 11),
    k: Optional[int] = None,
    random_state: int = 42,
    plot_elbow: bool = True,
    reference_date: Optional[datetime] = None,
) -> SegmentationReport:
    """
    Full pipeline: preprocess -> elbow -> K-Means -> silhouette.

    If k is None, optimal k is chosen via the elbow method.
    """
    if data is None:
        data = generate_mock_customer_data()

    prep = preprocess_data(data, reference_date=reference_date)
    X = prep.features_scaled

    elbow = find_optimal_k(
        X,
        k_range=k_range,
        random_state=random_state,
        plot=plot_elbow,
    )
    chosen_k = k if k is not None else elbow.optimal_k

    km = train_kmeans(X, chosen_k, random_state=random_state)
    sil = evaluate_clusters(X, km.labels)

    labeled = prep.features_raw.copy()
    labeled['cluster'] = km.labels

    return SegmentationReport(
        optimal_k=chosen_k,
        elbow=elbow,
        kmeans=km,
        silhouette=sil,
        labeled_users=labeled,
        preprocess=prep,
    )


def print_report(report: SegmentationReport) -> None:
    """Human-readable summary for notebooks / CLI."""
    print('=' * 60)
    print('Customer Segmentation (K-Means) — Bookstore')
    print('=' * 60)
    print(f"Users clustered     : {len(report.labeled_users)}")
    print(f"Features (scaled)   : {', '.join(report.preprocess.feature_names)}")
    print(f"Elbow search k      : {report.elbow.k_values}")
    print(f"WCSS per k          : {[round(v, 2) for v in report.elbow.wcss]}")
    print(f"Suggested elbow k   : {report.elbow.optimal_k}")
    print(f"Model k (used)      : {report.optimal_k}")
    print(f"Silhouette score    : {report.silhouette:.4f}")
    if report.elbow.plot_path:
        print(f"Elbow plot saved    : {report.elbow.plot_path}")
    print('-' * 60)
    print('Cluster sizes:')
    print(report.labeled_users['cluster'].value_counts().sort_index().to_string())
    print('-' * 60)
    print('Cluster centroids (raw feature means):')
    centroid_means = report.labeled_users.groupby('cluster')[FEATURE_COLUMNS].mean().round(3)
    print(centroid_means.to_string())
    print('=' * 60)


if __name__ == '__main__':
    report = run_segmentation_pipeline()
    print_report(report)
