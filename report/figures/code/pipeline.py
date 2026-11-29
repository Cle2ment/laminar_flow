"""End-to-end case pipeline: load, assemble, solve, post-process, write outputs."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .assembly import assemble_system
from .field import FlowField
from .outputs import (
    write_report_values_tex,
    write_summary_json,
    write_temperature_npz,
    write_wall_heat_csv,
)
from .plotting import (
    plot_flow_mask,
    plot_geometry,
    plot_peclet_distribution,
    plot_temperature_field,
    plot_temperature_profiles,
    plot_velocity_magnitude,
    plot_wall_heat_flux,
)
from .postprocess import (
    EnergyBalance,
    energy_balance,
    max_cell_peclet,
    wall_heat_flux_records,
)
from .solver import matrix_residual, solve_system

__all__ = ["CaseResult", "run_case"]

DEFAULT_INPUT = "data/given_flow_distribution.npz"
DEFAULT_OUTPUT_DIR = "outputs"


@dataclass
class CaseResult:
    """Everything computed in one run, plus the summary handed to the writers."""

    field: FlowField
    temperature: np.ndarray  # (ny, nx), NaN inside the solid
    solution_flat: np.ndarray  # solver vector in index_map order
    energy: EnergyBalance
    matrix_residual: float
    cell_peclet_max: float
    wall_records: list[dict]
    h_bar: float  # [W/(m^2 K)]
    nu: float  # Nu based on the obstacle side
    summary: dict


def build_summary(
    field: FlowField,
    energy: EnergyBalance,
    temperature: np.ndarray,
    h_bar: float,
    nu: float,
    matrix_residual: float,
    cell_peclet_max: float,
) -> dict:
    """Readable summary dict with units embedded in the field names."""
    i0, i1, j0, j1 = field.solid_bounds
    return {
        "case": "steady 2-D energy equation, prescribed divergence-free flow, "
        "isothermal square obstacle",
        "grid": {
            "n_y": field.ny,
            "n_x": field.nx,
            "dx_m": field.dx,
            "dy_m": field.dy,
            "H_m": field.H,
            "L_m": field.L,
        },
        "solid_obstacle": {
            "cells": field.solid_count,
            "side_m": field.D,
            "x_range_m": [i0 * field.dx, (i1 + 1) * field.dx],
            "y_range_m": [j0 * field.dy, (j1 + 1) * field.dy],
        },
        "fluid_cells": field.fluid_count,
        "properties": {
            "rho_kg_per_m3": field.rho,
            "cp_J_per_kgK": field.cp,
            "k_W_per_mK": field.k,
            "mu_Pa_s": field.mu,
            "T_in_K": field.T_in,
            "T_wall_K": field.T_wall,
        },
        "results": {
            "wall_heat_W_per_m": {k: float(v) for k, v in energy.q_wall.items()},
            "Q_total_W_per_m": float(energy.q_wall_total),
            "h_bar_W_per_m2K": float(h_bar),
            "Nu_B": float(nu),
            "Q_in_convection_W_per_m": float(energy.q_in_convection),
            "Q_in_diffusion_W_per_m": float(energy.q_in_diffusion),
            "Q_out_convection_W_per_m": float(energy.q_out_convection),
            "energy_residual_W_per_m": float(energy.residual),
            "energy_residual_relative": float(energy.relative),
            "T_min_K": float(np.nanmin(temperature)),
            "T_max_K": float(np.nanmax(temperature)),
            "cell_Pe_max": float(cell_peclet_max),
            "matrix_residual_dimensionless": float(matrix_residual),
        },
        "definitions": {
            "wall_heat": "Q_side = sum over side faces of k A (T_wall - T_P)/(d/2), "
            "per unit depth, positive into the fluid",
            "h_bar": "Q_total / (4 * D * (T_wall - T_in)) over the four wall faces",
            "Nu_B": "h_bar * D / k",
            "energy_residual": "Q_wall + Q_in_conv + Q_in_diff - Q_out_conv",
            "energy_residual_relative": "residual / (|Q_wall| + |Q_in_conv| "
            "+ |Q_in_diff| + |Q_out_conv|)",
            "cell_Pe": "max over internal faces of |rho cp u_n A| / (k A / delta)",
            "matrix_residual": "max|A x - b|_inf / (||A||_inf ||x||_inf + ||b||_inf), "
            "||A||_inf = maximum absolute row sum",
            "upwind": "first-order upwind by the sign of each face mass flux; "
            "diffusion central; obstacle walls Dirichlet at half a cell",
        },
    }


def run_case(
    input_path: str | Path = DEFAULT_INPUT,
    output_dir: str | Path = DEFAULT_OUTPUT_DIR,
    figures: bool = True,
) -> CaseResult:
    """Run the full case and write all deliverables into ``output_dir``."""
    field = FlowField.from_npz(input_path)
    system = assemble_system(field)
    solution = solve_system(system.matrix, system.rhs)
    m_residual = matrix_residual(system.matrix, system.rhs, solution)

    temperature = np.full(field.fluid.shape, np.nan)
    temperature[field.fluid] = solution

    balance = energy_balance(field, solution)
    records = wall_heat_flux_records(field, solution)
    pe_max = max_cell_peclet(field)
    delta_t = field.T_wall - field.T_in
    h_bar = balance.q_wall_total / (4.0 * field.D * delta_t)
    nu = h_bar * field.D / field.k

    results = {
        "ResultsQWest": balance.q_wall["west"],
        "ResultsQEast": balance.q_wall["east"],
        "ResultsQBottom": balance.q_wall["bottom"],
        "ResultsQTop": balance.q_wall["top"],
        "ResultsQTotal": balance.q_wall_total,
        "ResultsHbar": h_bar,
        "ResultsNu": nu,
        "ResultsEnergyResidual": balance.residual,
        "ResultsEnergyRelative": balance.relative,
        "ResultsTMin": float(np.nanmin(temperature)),
        "ResultsTMax": float(np.nanmax(temperature)),
        "ResultsPeMax": pe_max,
        "ResultsCellCount": field.fluid_count,
        "ResultsMatrixResidual": m_residual,
        "ResultsQInConvection": balance.q_in_convection,
        "ResultsQInDiffusion": balance.q_in_diffusion,
        "ResultsQOutConvection": balance.q_out_convection,
    }

    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    summary = build_summary(field, balance, temperature, h_bar, nu, m_residual, pe_max)
    case = CaseResult(
        field=field,
        temperature=temperature,
        solution_flat=solution,
        energy=balance,
        matrix_residual=m_residual,
        cell_peclet_max=pe_max,
        wall_records=records,
        h_bar=h_bar,
        nu=nu,
        summary=summary,
    )

    write_temperature_npz(out_dir / "temperature.npz", field, temperature)
    write_wall_heat_csv(out_dir / "wall_heat_flux.csv", records)
    write_summary_json(out_dir / "summary.json", summary)
    write_report_values_tex(out_dir / "report_values.tex", results)

    if figures:
        fig_dir = out_dir / "figures"
        fig_dir.mkdir(exist_ok=True)
        plot_flow_mask(field, fig_dir / "flow_mask.png")
        plot_velocity_magnitude(field, fig_dir / "velocity_magnitude.png")
        plot_temperature_field(field, temperature, fig_dir / "temperature_field.png")
        plot_temperature_profiles(
            field, temperature, fig_dir / "temperature_profiles.png"
        )
        plot_wall_heat_flux(field, records, fig_dir / "wall_heat_flux.png")
        plot_geometry(field, fig_dir / "geometry.png")
        plot_peclet_distribution(field, fig_dir / "peclet_distribution.png")

    return case
