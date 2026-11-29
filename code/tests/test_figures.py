"""Focused tests for the report figure suite.

Verifies the data-fidelity contract of the figures (unchanged profile
interpolation, all 64 wall samples, every internal-face Peclet number)
and that a plain pipeline run writes the full PNG + PDF figure set.
"""

import struct

import numpy as np
import pytest

from square_flow.assembly import iter_faces
from square_flow.plotting import (
    PROFILE_X_M,
    TEMPERATURE_ZOOM_BOUNDS_MM,
    face_window,
    internal_face_peclet,
    profile_sections,
    temperature_profile,
    wall_flux_series,
    write_case_figures,
)
from square_flow.postprocess import WALL_SIDES, max_cell_peclet

FIGURE_STEMS = (
    "flow_mask",
    "velocity_magnitude",
    "temperature_field",
    "temperature_profiles",
    "wall_heat_flux",
    "geometry",
    "peclet_distribution",
)

EXPECTED_PNG_WIDTH_PX = round(159 / 25.4 * 300)  # 159 mm A4 text width at 300 dpi


def png_width_px(path) -> int:
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", f"{path.name} is not a PNG"
    width, _height = struct.unpack(">II", data[16:24])
    return width


def test_profile_interpolation_unchanged(real_case):
    """x = 40/60/90 mm profiles use the exact linear cell-centre interpolation."""
    case, _ = real_case
    field, t = case.field, case.temperature
    for x_query in PROFILE_X_M:
        values = temperature_profile(field, t, x_query)
        assert values.shape == (field.ny,)  # all 48 y samples
        assert np.isfinite(values).all()
        # Independent per-sample interpolation reference (np.interp, point by
        # point, not the project's vectorised formula).
        pos = x_query / field.dx - 0.5
        i0 = int(np.clip(np.floor(pos), 0, field.nx - 2))
        reference = np.array(
            [
                np.interp(
                    x_query,
                    (field.x[i0], field.x[i0 + 1]),
                    (t[j, i0], t[j, i0 + 1]),
                )
                for j in range(field.ny)
            ]
        )
        assert np.allclose(values, reference, rtol=0.0, atol=1e-12)
    assert set(profile_sections(field, t)) == set(PROFILE_X_M)


def test_temperature_zoom_bounds_match_faces(field):
    """The shared zoom constant must land exactly on real face boundaries.

    Guards the magnified temperature panel (x = 15-60 mm, y = 5-25 mm): a
    future change to the panel limits, the face window or the dashed marker
    rectangle would break this test instead of silently drifting.
    """
    assert TEMPERATURE_ZOOM_BOUNDS_MM == (15.0, 60.0, 5.0, 25.0)
    x0, x1, y0, y1 = TEMPERATURE_ZOOM_BOUNDS_MM
    i0, i1 = face_window(field.dx, x0, x1)
    j0, j1 = face_window(field.dy, y0, y1)
    assert (i0, i1, j0, j1) == (24, 96, 8, 40)
    # The window edges are real grid faces of the shipped case.
    assert field.x_faces[i0] * 1e3 == pytest.approx(x0, abs=1e-9)
    assert field.x_faces[i1] * 1e3 == pytest.approx(x1, abs=1e-9)
    assert field.y_faces[j0] * 1e3 == pytest.approx(y0, abs=1e-9)
    assert field.y_faces[j1] * 1e3 == pytest.approx(y1, abs=1e-9)
    # The window stays inside the domain and contains the whole obstacle.
    assert 0 <= i0 < i1 <= field.nx
    assert 0 <= j0 < j1 <= field.ny
    oi0, oi1, oj0, oj1 = field.solid_bounds
    assert i0 < oi0 and oi1 < i1
    assert j0 < oj0 and oj1 < j1


def test_wall_flux_series_keeps_all_64_faces(real_case):
    """16 samples per wall, 64 in total; per-side integrals match Q'_side."""
    case, _ = real_case
    series = wall_flux_series(case.wall_records)
    assert set(series) == set(WALL_SIDES)
    total = 0
    for side in WALL_SIDES:
        data = series[side]
        assert data["coord_mm"].size == 16
        total += int(data["coord_mm"].size)
        assert (np.diff(data["coord_mm"]) > 0).all()  # sorted along the wall
        assert np.isfinite(data["q_W_per_m2"]).all()
        assert data["q_total_W_per_m"] == pytest.approx(
            case.energy.q_wall[side], rel=1e-12
        )
    assert total == 64
    assert len(case.wall_records) == 64


def test_internal_face_peclet_complete(real_case):
    """Every internal face is counted and the maximum equals max_cell_peclet."""
    case, _ = real_case
    field = case.field
    pe = internal_face_peclet(field)
    assert set(pe) == {"x", "y"}
    expected = {"x": 0, "y": 0}
    for face in iter_faces(field):
        if face.kind == "internal" and face.diffusion > 0.0:
            expected[face.orientation] += 1
    assert pe["x"].size == expected["x"]
    assert pe["y"].size == expected["y"]
    combined = np.concatenate([pe["x"], pe["y"]])
    assert float(combined.max()) == max_cell_peclet(field)
    assert float(combined.max()) == pytest.approx(1.9157, abs=5e-4)
    assert float(combined.min()) >= 0.0


def test_pipeline_writes_full_figure_set(real_case):
    """A plain `square-flow` run writes all seven figures as PNG + PDF."""
    _, out_dir = real_case
    figures = out_dir / "figures"
    for stem in FIGURE_STEMS:
        for suffix in ("png", "pdf"):
            path = figures / f"{stem}.{suffix}"
            assert path.is_file(), f"missing {path.name}"
            assert path.stat().st_size > 10_000, f"too small: {path.name}"


def test_write_case_figures_reports_and_sizes(real_case, tmp_path):
    """write_case_figures writes every file; PNGs use the 159 mm A4 text width."""
    case, _ = real_case
    fig_dir = tmp_path / "figs"
    written = write_case_figures(
        case.field, case.temperature, case.wall_records, fig_dir
    )
    assert len(written) == 2 * len(FIGURE_STEMS)
    for stem in FIGURE_STEMS:
        png = fig_dir / f"{stem}.png"
        pdf = fig_dir / f"{stem}.pdf"
        assert png.is_file() and png.stat().st_size > 10_000
        assert pdf.is_file() and pdf.stat().st_size > 10_000
        assert pdf.read_bytes()[:5] == b"%PDF-"
        assert abs(png_width_px(png) - EXPECTED_PNG_WIDTH_PX) <= 1


def test_figure_pdf_embeds_editable_fonts(real_case, tmp_path):
    """PDF twins use TrueType (fonttype 42) text, not outlined glyphs."""
    case, _ = real_case
    fig_dir = tmp_path / "figs"
    write_case_figures(case.field, case.temperature, case.wall_records, fig_dir)
    data = (fig_dir / "temperature_field.pdf").read_bytes()
    assert b"FontFile2" in data  # embedded TrueType subset (editable text)
