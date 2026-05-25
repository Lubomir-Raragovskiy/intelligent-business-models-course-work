"""Customer segmentation (K-Means) for the bookstore e-commerce platform."""

__all__ = [
    'generate_mock_customer_data',
    'preprocess_data',
    'find_optimal_k',
    'train_kmeans',
    'evaluate_clusters',
    'run_segmentation_pipeline',
]


def __getattr__(name: str):
    if name in __all__:
        from . import pipeline

        return getattr(pipeline, name)
    raise AttributeError(f'module {__name__!r} has no attribute {name!r}')
