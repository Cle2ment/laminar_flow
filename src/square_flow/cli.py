"""Command-line interface: ``uv run square-flow [--input PATH] [--output-dir DIR]``."""

from __future__ import annotations

import argparse
import sys

import numpy as np

from .pipeline import DEFAULT_INPUT, DEFAULT_OUTPUT_DIR, run_case

__all__ = ["main"]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="square-flow",
        description="Steady 2-D energy-equation FVM solver on a prescribed flow "
        "field with an isothermal square obstacle.",
    )
    parser.add_argument(
        "--input",
        default=DEFAULT_INPUT,
        help=f"input .npz path (default: {DEFAULT_INPUT}, "
        "resolved against the working directory)",
    )
    parser.add_argument(
        "--output-dir",
        default=DEFAULT_OUTPUT_DIR,
        help=f"output directory (default: {DEFAULT_OUTPUT_DIR})",
    )
    parser.add_argument(
        "--no-figures", action="store_true", help="skip figure generation"
    )
    args = parser.parse_args(argv)

    case = run_case(args.input, args.output_dir, figures=not args.no_figures)
    e = case.energy
    field = case.field
    print("square-flow: steady 2-D energy equation solver")
    print(f"  input          : {args.input}")
    print(f"  fluid unknowns : {field.fluid_count}")
    print(
        f"  Q'_wall        : {e.q_wall_total:.6g} W/m "
        f"(west {e.q_wall['west']:.6g}, east {e.q_wall['east']:.6g}, "
        f"bottom {e.q_wall['bottom']:.6g}, top {e.q_wall['top']:.6g})"
    )
    print(f"  h_bar          : {case.h_bar:.6g} W/(m^2 K), Nu_B = {case.nu:.6g}")
    print(
        f"  T range        : [{float(np.nanmin(case.temperature)):.6g}, "
        f"{float(np.nanmax(case.temperature)):.6g}] K, "
        f"cell Pe max = {case.cell_peclet_max:.6g}"
    )
    print(f"  energy residual: {e.residual:.6g} W/m (relative {e.relative:.6g})")
    print(f"  matrix residual: {case.matrix_residual:.6g} (dimensionless inf-norm)")
    print(f"  outputs in     : {args.output_dir}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
