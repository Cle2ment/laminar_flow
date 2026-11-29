"""Regenerate and archive every figure used by the LaTeX report.

Run from the repository root::

    uv run --project code python report/figures/code/reproduce_figures.py

The canonical numerical and plotting implementation lives in ``code/``. This
script runs that implementation, copies the PDF/PNG figure bundle and its QA
records into ``report/figures/``, and refreshes the plotting-source snapshots
in ``report/figures/code/``.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

FIGURE_DIR = Path(__file__).resolve().parents[1]
CODE_DIR = FIGURE_DIR.parents[1] / "code"
SNAPSHOT_DIR = FIGURE_DIR / "code"
FIGURE_NAMES = (
    "geometry",
    "flow_mask",
    "velocity_magnitude",
    "temperature_field",
    "temperature_profiles",
    "wall_heat_flux",
    "peclet_distribution",
)
SOURCE_NAMES = ("plotting.py", "figure_style.py", "pipeline.py")


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _copy_file(source: Path, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, target)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--input",
        type=Path,
        default=None,
        help="input NPZ (default: code/data/given_flow_distribution.npz)",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=None,
        help="working output directory (default: code/outputs)",
    )
    args = parser.parse_args(argv)

    input_path = (
        args.input.resolve()
        if args.input is not None
        else CODE_DIR / "data" / "given_flow_distribution.npz"
    )
    output_dir = args.output_dir.resolve() if args.output_dir else CODE_DIR / "outputs"

    try:
        from square_flow.pipeline import run_case
    except ImportError as error:
        parser.error(
            "square_flow is not installed; run 'uv sync --extra dev' in code/ first"
        )
        raise error

    case = run_case(input_path, output_dir, figures=True)
    generated = output_dir / "figures"

    for name in FIGURE_NAMES:
        for suffix in (".pdf", ".png"):
            _copy_file(generated / f"{name}{suffix}", FIGURE_DIR / f"{name}{suffix}")

    report_values = FIGURE_DIR.parent / "report_values.tex"
    _copy_file(output_dir / "report_values.tex", report_values)

    for name in SOURCE_NAMES:
        _copy_file(
            CODE_DIR / "src" / "square_flow" / name,
            SNAPSHOT_DIR / name,
        )

    qa_source = generated / "qa"
    if qa_source.is_dir():
        for source in qa_source.iterdir():
            if source.is_file():
                _copy_file(source, FIGURE_DIR / "qa" / source.name)

    manifest = {
        "input_file": "data/given_flow_distribution.npz",
        "input_sha256": _sha256(input_path),
        "regeneration": "uv run --project code python report/figures/code/reproduce_figures.py (from repository root)",
        "plotting_code": [f"code/{name}" for name in SOURCE_NAMES],
        "plotting_code_sha256": {
            name: _sha256(SNAPSHOT_DIR / name) for name in SOURCE_NAMES
        },
        "report_values_sha256": _sha256(report_values),
        "figures": {
            name: {
                suffix.removeprefix("."): _sha256(FIGURE_DIR / f"{name}{suffix}")
                for suffix in (".pdf", ".png")
            }
            for name in FIGURE_NAMES
        },
        "numerical_results": {
            "Q_total_W_per_m": case.energy.q_wall_total,
            "Nu_B": case.nu,
            "T_min_K": float(case.temperature[case.field.fluid].min()),
            "T_max_K": float(case.temperature[case.field.fluid].max()),
            "Pe_max": case.cell_peclet_max,
            "energy_residual_W_per_m": case.energy.residual,
        },
    }
    (FIGURE_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Archived {len(FIGURE_NAMES) * 2} figure files in {FIGURE_DIR}")
    print(f"Plotting source snapshots: {', '.join(SOURCE_NAMES)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
