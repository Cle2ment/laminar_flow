"""Full real-data case: solver quality, conservation and deliverable files.

Physical fluxes are recomputed here with independent explicit loops (not by
reusing the post-processing aggregates), so a bookkeeping bug in the library
cannot hide behind a consistent-but-wrong summary.
"""

import json

import numpy as np
import pytest
import scipy.sparse as sp

from square_flow.assembly import assemble_system
from square_flow.postprocess import WALL_SIDES

# Independent reference solution (same upwinding and half-grid wall treatment),
# rounded to 6 significant digits.  Tolerance chosen above pure rounding error
# (~2e-6 relative) but orders of magnitude below any discretisation or
# indexing mistake; a mismatch must be investigated, never tuned away.
BENCHMARK = {
    "q_west": 1.27724,
    "q_east": 0.30586,
    "q_top": 0.79467,
    "q_bottom": 0.79466,
    "q_total": 3.17244,
    "h_bar": 7.9311,
    "nu": 3.0504,
    "t_max": 309.739,
    "t_min": 300.0,
    "pe_max": 1.92,
}


def test_temperature_bounded_by_boundary_values(real_case):
    case, _ = real_case
    t = case.temperature
    assert np.nanmin(t) >= 300.0 - 1e-9
    assert np.nanmax(t) <= 310.0 + 1e-9


def test_matrix_residual_small(real_case):
    case, _ = real_case
    assert case.matrix_residual < 1e-10


def test_energy_residual_small(real_case):
    case, _ = real_case
    assert abs(case.energy.residual) < 1e-8  # [W/m]
    denom = (
        abs(case.energy.q_wall_total)
        + abs(case.energy.q_in_convection)
        + abs(case.energy.q_in_diffusion)
        + abs(case.energy.q_out_convection)
    )
    assert case.energy.relative == pytest.approx(
        case.energy.residual / denom, rel=1e-15
    )


def test_wall_heats_sum_to_total(real_case):
    case, _ = real_case
    assert case.energy.q_wall.keys() >= set(WALL_SIDES)
    total = sum(case.energy.q_wall[side] for side in WALL_SIDES)
    assert total == case.energy.q_wall_total
    assert set(case.summary["results"]["wall_heat_W_per_m"]) == set(WALL_SIDES)


def test_independent_wall_heat_fluxes(real_case):
    """Recompute the four wall heats directly from the temperature field."""
    case, _ = real_case
    field = case.field
    t = case.temperature
    k, dx, dy, tw = field.k, field.dx, field.dy, field.T_wall
    i0, i1, j0, j1 = field.solid_bounds

    q_west = float(np.sum(k * dy * (tw - t[j0 : j1 + 1, i0 - 1]) / (0.5 * dx)))
    q_east = float(np.sum(k * dy * (tw - t[j0 : j1 + 1, i1 + 1]) / (0.5 * dx)))
    q_bottom = float(np.sum(k * dx * (tw - t[j0 - 1, i0 : i1 + 1]) / (0.5 * dy)))
    q_top = float(np.sum(k * dx * (tw - t[j1 + 1, i0 : i1 + 1]) / (0.5 * dy)))

    for name, value in (
        ("west", q_west),
        ("east", q_east),
        ("bottom", q_bottom),
        ("top", q_top),
    ):
        assert value == pytest.approx(case.energy.q_wall[name], rel=1e-12)


def test_independent_boundary_fluxes(real_case):
    """Recompute inlet/outlet convective and inlet diffusive fluxes explicitly."""
    case, _ = real_case
    field = case.field
    t = case.temperature
    rho_cp = field.rho * field.cp
    dy, dx = field.dy, field.dx

    q_in_conv = float(np.sum(rho_cp * field.u_face[:, 0] * dy * field.T_in))
    d_inlet = field.k * dy / (0.5 * dx)
    q_in_diff = float(np.sum(d_inlet * (field.T_in - t[:, 0])))
    q_out_conv = float(
        np.sum(rho_cp * field.u_face[:, field.nx] * dy * t[:, field.nx - 1])
    )

    assert q_in_conv == pytest.approx(case.energy.q_in_convection, rel=1e-12)
    assert q_in_diff == pytest.approx(case.energy.q_in_diffusion, rel=1e-12)
    assert q_out_conv == pytest.approx(case.energy.q_out_convection, rel=1e-12)
    assert q_out_conv > 0 and q_in_conv > 0


def test_closure_against_matrix_equations(real_case):
    """Sum of all equations equals -(Q_wall + Q_in_conv + Q_in_diff - Q_out_conv)."""
    case, _ = real_case
    field = case.field
    system = assemble_system(field)
    imbalance = float(np.sum(system.matrix @ case.solution_flat - system.rhs))
    assert case.energy.residual == pytest.approx(-imbalance, abs=1e-9)


def test_m_matrix_on_real_system(real_case):
    case, _ = real_case
    system = assemble_system(case.field)
    off = (system.matrix - sp.diags(system.matrix.diagonal())).tocsr()
    assert (off.data <= 0).all()


def test_matrix_coefficients_on_real_grid(field):
    """Explicit D = kA/d (internal) and D = 2kA/d (Dirichlet wall) on the real grid."""
    from square_flow.assembly import iter_faces

    internal_x = next(
        f for f in iter_faces(field) if f.kind == "internal" and f.orientation == "x"
    )
    internal_y = next(
        f for f in iter_faces(field) if f.kind == "internal" and f.orientation == "y"
    )
    assert internal_x.diffusion == pytest.approx(field.k * field.dy / field.dx)
    assert internal_y.diffusion == pytest.approx(field.k * field.dx / field.dy)
    wall = next(f for f in iter_faces(field) if f.side == "west")
    assert wall.diffusion == pytest.approx(2.0 * field.k * field.dy / field.dx)


def test_h_bar_and_nu_consistency(real_case):
    case, _ = real_case
    field = case.field
    h_from_q = case.energy.q_wall_total / (4.0 * field.D * (field.T_wall - field.T_in))
    assert case.h_bar == pytest.approx(h_from_q, rel=1e-15)
    assert case.nu == pytest.approx(case.h_bar * field.D / field.k, rel=1e-15)


def test_against_independent_benchmark(real_case):
    case, _ = real_case
    e = case.energy
    checks = [
        (e.q_wall["west"], BENCHMARK["q_west"], 1e-5),
        (e.q_wall["east"], BENCHMARK["q_east"], 1e-5),
        (e.q_wall["top"], BENCHMARK["q_top"], 1e-5),
        (e.q_wall["bottom"], BENCHMARK["q_bottom"], 1e-5),
        (e.q_wall_total, BENCHMARK["q_total"], 1e-5),
        (case.h_bar, BENCHMARK["h_bar"], 1e-5),
        (case.nu, BENCHMARK["nu"], 1e-5),
        (float(np.nanmax(case.temperature)), BENCHMARK["t_max"], 1e-5),
        (float(np.nanmin(case.temperature)), BENCHMARK["t_min"], 1e-6),
        (case.cell_peclet_max, BENCHMARK["pe_max"], 5e-3),
    ]
    for value, reference, tol in checks:
        assert value == pytest.approx(reference, rel=tol), (
            f"mismatch against independent benchmark: got {value!r}, expected {reference!r}"
        )


def test_deliverable_files(real_case):
    case, out_dir = real_case
    t_file = out_dir / "temperature.npz"
    data = np.load(t_file)
    assert set(data.files) >= {"temperature", "fluid", "x", "y"}
    assert data["temperature"].shape == (48, 192)
    assert np.isnan(data["temperature"][~data["fluid"].astype(bool)]).all()
    assert np.isfinite(data["temperature"][data["fluid"].astype(bool)]).all()

    summary = json.loads((out_dir / "summary.json").read_text(encoding="utf-8"))
    assert summary["fluid_cells"] == 8960
    assert summary["grid"]["n_y"] == 48 and summary["grid"]["n_x"] == 192

    csv_lines = (
        (out_dir / "wall_heat_flux.csv")
        .read_text(encoding="utf-8")
        .strip()
        .splitlines()
    )
    assert len(csv_lines) == 1 + 64  # header + 16 faces per wall
    assert csv_lines[0] == "wall,x_m,y_m,area_m,q_W_per_m2,q_W_per_m"

    macros = (out_dir / "report_values.tex").read_text(encoding="utf-8")
    for name in (
        "ResultsQWest",
        "ResultsQEast",
        "ResultsQBottom",
        "ResultsQTop",
        "ResultsQTotal",
        "ResultsHbar",
        "ResultsNu",
        "ResultsEnergyResidual",
        "ResultsEnergyRelative",
        "ResultsTMin",
        "ResultsTMax",
        "ResultsPeMax",
        "ResultsCellCount",
        "ResultsMatrixResidual",
        "ResultsQInConvection",
        "ResultsQInDiffusion",
        "ResultsQOutConvection",
    ):
        assert f"\\newcommand{{\\{name}}}" in macros
    assert "\\newcommand{\\ResultsCellCount}{8960}" in macros

    figures = out_dir / "figures"
    for name in (
        "flow_mask",
        "velocity_magnitude",
        "temperature_field",
        "temperature_profiles",
        "wall_heat_flux",
    ):
        png = figures / f"{name}.png"
        assert png.stat().st_size > 10_000


def test_solid_cells_are_not_unknowns_real(field):
    system = assemble_system(field)
    assert system.n_cells == 8960
    assert (system.index_map[~field.fluid] == -1).all()
