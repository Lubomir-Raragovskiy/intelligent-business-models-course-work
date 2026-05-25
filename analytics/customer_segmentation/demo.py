"""
Quick demo: mock data -> full segmentation pipeline.

Usage (from repo root):
  pip install -r analytics/requirements.txt
  python -m analytics.customer_segmentation.demo
"""

from .pipeline import generate_mock_customer_data, print_report, run_segmentation_pipeline


def main() -> None:
    mock = generate_mock_customer_data(n_users=150, seed=7)
    report = run_segmentation_pipeline(
        data=mock,
        k_range=range(2, 11),
        plot_elbow=True,
    )
    print_report(report)


if __name__ == '__main__':
    main()
