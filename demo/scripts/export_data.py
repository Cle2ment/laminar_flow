#!/usr/bin/env python3
"""Export the Three.js demo data from the archived course-project results.

Run from the repository root::

    uv run --project code python demo/scripts/export_data.py

Inputs (read-only, never modified):

- ``code/data/given_flow_distribution.npz`` (prescribed face velocities, mask)
- ``code/outputs/temperature.npz`` (solved cell-centre temperature)
- ``code/outputs/summary.json`` (scalar results)
- ``code/outputs/wall_heat_flux.csv`` (64 obstacle-wall faces)

Outputs: ``demo/public/data/`` per ``demo/CONTRACT.md``.  The script does not
import ``square_flow``; it only needs the standard library, numpy and
matplotlib (for the two exact colour LUTs).
"""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path
from typing import Any

import matplotlib
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
FLOW_NPZ = ROOT / "code" / "data" / "given_flow_distribution.npz"
TEMPERATURE_NPZ = ROOT / "code" / "outputs" / "temperature.npz"
SUMMARY_JSON = ROOT / "code" / "outputs" / "summary.json"
WALL_FLUX_CSV = ROOT / "code" / "outputs" / "wall_heat_flux.csv"
OUT_DIR = ROOT / "demo" / "public" / "data"

# Contract constants (demo/CONTRACT.md).
NX = 192
NY = 48
FLUID_CELLS = 8960
SOLID_CELLS = 256
DEPTH_DISPLAY_M = 0.03
PROFILE_X_M = (0.04, 0.06, 0.09)
WALL_SIDES = ("west", "east", "bottom", "top")
WALL_SAMPLES = 64
LUT_LEVELS = 256
LUT_BYTES = LUT_LEVELS * 4
COLORS = {"solid": "#B7B7B7", "fluid": "#DCE6F1"}
CASE_TITLE = "给定流场下方形障碍物绕流的稳态对流传热"
DISCLAIMER = "二维稳态场；深度方向为展示性挤出，未求解温度变化"


def fail(message: str) -> None:
    """Abort with a readable self-check failure (non-zero exit)."""
    raise AssertionError(message)


def check(condition: bool, message: str) -> None:
    if not condition:
        fail(message)


def check_close(actual: float, expected: float, tol: float, label: str) -> None:
    check(
        abs(actual - expected) <= tol,
        f"{label}: |{actual!r} - {expected!r}| = {abs(actual - expected)!r} > {tol!r}",
    )


def write_bytes(path: Path, payload: bytes) -> int:
    path.write_bytes(payload)
    return len(payload)


def f32_bytes(array: np.ndarray) -> bytes:
    """Little-endian float32, C order (contract section '生成文件')."""
    return np.ascontiguousarray(array, dtype=np.dtype("<f4")).tobytes()


def u8_bytes(array: np.ndarray) -> bytes:
    return np.ascontiguousarray(array, dtype=np.dtype("u1")).tobytes()


def json_bytes(payload: Any) -> bytes:
    return (
        json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    ).encode("utf-8")


def load_inputs() -> tuple[dict[str, Any], dict[str, Any], dict[str, Any]]:
    flow = np.load(FLOW_NPZ)
    temperature_npz = np.load(TEMPERATURE_NPZ)
    summary = json.loads(SUMMARY_JSON.read_text(encoding="utf-8"))

    u_face = np.asarray(flow["u_face"], dtype=np.float64)
    v_face = np.asarray(flow["v_face"], dtype=np.float64)
    fluid = np.asarray(flow["fluid"], dtype=bool)
    temperature = np.asarray(temperature_npz["temperature"], dtype=np.float64)

    check(
        u_face.shape == (NY, NX + 1),
        f"u_face shape {u_face.shape} expected {(NY, NX + 1)}",
    )
    check(
        v_face.shape == (NY + 1, NX),
        f"v_face shape {v_face.shape} expected {(NY + 1, NX)}",
    )
    check(fluid.shape == (NY, NX), f"fluid shape {fluid.shape} expected {(NY, NX)}")
    check(
        temperature.shape == (NY, NX),
        f"temperature shape {temperature.shape} expected {(NY, NX)}",
    )
    check(
        np.array_equal(fluid, np.asarray(temperature_npz["fluid"], dtype=bool)),
        "fluid mask differs between flow input and temperature output",
    )

    grid = {
        "nx": NX,
        "ny": NY,
        "dx": float(flow["dx"]),
        "dy": float(flow["dy"]),
        "L": float(flow["L"]),
        "H": float(flow["H"]),
        "T_in": float(flow["T_in"]),
        "T_wall": float(flow["T_wall"]),
    }
    cell_y = float(flow["dy"]) * (np.arange(NY, dtype=np.float64) + 0.5)
    check_close(
        float(np.max(np.abs(cell_y - np.asarray(flow["y"], dtype=np.float64)))),
        0.0,
        1e-12,
        "y cell centres vs (j+0.5)*dy",
    )

    fields = {
        "u_face": u_face,
        "v_face": v_face,
        "fluid": fluid,
        "temperature": temperature,
        "cell_y": cell_y,
    }
    return fields, grid, summary


def build_speed(
    u_face: np.ndarray, v_face: np.ndarray, fluid: np.ndarray
) -> np.ndarray:
    """Same cell-centre average as plotting.plot_velocity_magnitude."""
    u_centre = 0.5 * (u_face[:, :-1] + u_face[:, 1:])
    v_centre = 0.5 * (v_face[:-1, :] + v_face[1:, :])
    speed = np.hypot(u_centre, v_centre)
    return np.where(fluid, speed, 0.0)


def fill_temperature(temperature: np.ndarray, fluid: np.ndarray, t_wall: float):
    filled = np.where(fluid, temperature, t_wall)
    check(
        bool(np.all(np.isfinite(filled))),
        "temperature still contains non-finite values after filling the solid",
    )
    return filled


def temperature_profile(
    temperature: np.ndarray, dx: float, nx: int, x_query: float
) -> np.ndarray:
    """Linear cell-centre interpolation, identical to temperature_profile()."""
    pos = x_query / dx - 0.5
    i0 = int(np.clip(np.floor(pos), 0, nx - 2))
    weight = float(pos - i0)
    return (1.0 - weight) * temperature[:, i0] + weight * temperature[:, i0 + 1]


def build_profiles(
    temperature: np.ndarray, dx: float, cell_y: np.ndarray
) -> list[dict[str, Any]]:
    profiles = []
    for x_query in PROFILE_X_M:
        series = temperature_profile(temperature, dx, NX, x_query)
        check(
            series.shape == (NY,),
            f"profile x={x_query}: {series.shape[0]} samples, expected {NY}",
        )
        check(
            bool(np.all(np.isfinite(series))),
            f"profile x={x_query} contains non-finite values",
        )
        profiles.append(
            {
                "x": float(x_query),
                "y": [float(value) for value in cell_y],
                "T": [float(value) for value in series],
            }
        )
    return profiles


def read_wall_flux() -> list[dict[str, Any]]:
    with WALL_FLUX_CSV.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))

    check(
        len(rows) == WALL_SAMPLES,
        f"wall_heat_flux.csv has {len(rows)} rows, expected {WALL_SAMPLES}",
    )
    records = []
    for row in rows:
        side = row["wall"]
        check(side in WALL_SIDES, f"unknown wall side {side!r} in wall_heat_flux.csv")
        records.append(
            {
                "wall": side,
                "x_m": float(row["x_m"]),
                "y_m": float(row["y_m"]),
                "q2": float(row["q_W_per_m2"]),
                "q1": float(row["q_W_per_m"]),
            }
        )
    return records


def build_wall_flux(records: list[dict[str, Any]]) -> dict[str, Any]:
    samples = []
    totals: dict[str, float] = {}
    for side in WALL_SIDES:
        side_records = [record for record in records if record["wall"] == side]
        check(
            side_records,
            f"wall side {side!r} has no samples in wall_heat_flux.csv",
        )
        # West/east walls run along y, bottom/top along x (contract coordinates).
        coord_key = "y_m" if side in ("west", "east") else "x_m"
        side_records.sort(key=lambda record: record[coord_key])
        for record in side_records:
            samples.append(
                {
                    "wall": side,
                    "coord": float(record[coord_key]),
                    "q2": float(record["q2"]),
                    "q1": float(record["q1"]),
                }
            )
        totals[side] = float(sum(record["q1"] for record in side_records))

    check(
        len(samples) == WALL_SAMPLES,
        f"wall_flux samples: {len(samples)}, expected {WALL_SAMPLES}",
    )
    q2_values = np.asarray([sample["q2"] for sample in samples], dtype=np.float64)
    return {
        "sides": list(WALL_SIDES),
        "samples": samples,
        "totals": totals,
        "q2_min": float(q2_values.min()),
        "q2_max": float(q2_values.max()),
    }


def build_lut(name: str) -> bytes:
    """Exact matplotlib LUT as sRGB bytes (:class:`matplotlib.colors.Colormap`)."""
    colormap = matplotlib.colormaps[name]
    check(
        colormap.N == LUT_LEVELS,
        f"colormap {name!r} has {colormap.N} levels, expected {LUT_LEVELS}",
    )
    positions = np.arange(LUT_LEVELS, dtype=np.float64) / (LUT_LEVELS - 1)
    # bytes=True is the same 8-bit quantization matplotlib writes to PNG.
    rgba = colormap(positions, bytes=True)
    rgba = np.ascontiguousarray(rgba, dtype=np.uint8)
    rgba[:, 3] = 255
    check(
        rgba.shape == (LUT_LEVELS, 4),
        f"colormap {name!r} LUT shape {rgba.shape}, expected {(LUT_LEVELS, 4)}",
    )
    return rgba.tobytes()


def build_manifest(
    grid: dict[str, Any],
    summary: dict[str, Any],
    speed_max: float,
    q2_max: float,
) -> dict[str, Any]:
    results = summary["results"]
    obstacle = summary["solid_obstacle"]
    return {
        "case": CASE_TITLE,
        "disclaimer": DISCLAIMER,
        "grid": {
            "nx": grid["nx"],
            "ny": grid["ny"],
            "dx": grid["dx"],
            "dy": grid["dy"],
            "L": grid["L"],
            "H": grid["H"],
        },
        "depth_m": DEPTH_DISPLAY_M,
        "obstacle": {
            "x0": float(obstacle["x_range_m"][0]),
            "x1": float(obstacle["x_range_m"][1]),
            "y0": float(obstacle["y_range_m"][0]),
            "y1": float(obstacle["y_range_m"][1]),
            "T_K": float(summary["properties"]["T_wall_K"]),
        },
        "ranges": {
            "T_K": [grid["T_in"], grid["T_wall"]],
            "speed_m_per_s": [0.0, float(speed_max)],
            "q2_W_per_m2": [0.0, float(q2_max)],
        },
        "scalars": {
            "Q_total_W_per_m": float(results["Q_total_W_per_m"]),
            "h_bar_W_per_m2K": float(results["h_bar_W_per_m2K"]),
            "Nu_B": float(results["Nu_B"]),
            "Pe_max": float(results["cell_Pe_max"]),
            "T_min_K": float(results["T_min_K"]),
            "T_max_K": float(results["T_max_K"]),
            "energy_residual_W_per_m": float(results["energy_residual_W_per_m"]),
            "energy_residual_relative": float(results["energy_residual_relative"]),
            "matrix_residual": float(results["matrix_residual_dimensionless"]),
            "fluid_cells": int(summary["fluid_cells"]),
            "wall_heat_W_per_m": {
                side: float(results["wall_heat_W_per_m"][side]) for side in WALL_SIDES
            },
        },
        "colors": dict(COLORS),
    }


def self_check(
    fields: dict[str, Any],
    grid: dict[str, Any],
    summary: dict[str, Any],
    wall_flux: dict[str, Any],
    profiles: list[dict[str, Any]],
    speed_max: float,
    luts: dict[str, bytes],
) -> dict[str, float]:
    fluid = fields["fluid"]
    temperature = fields["temperature"]
    fluid_count = int(fluid.sum())
    solid_count = int((~fluid).sum())
    check(
        fluid_count == FLUID_CELLS,
        f"fluid cells: {fluid_count}, expected {FLUID_CELLS}",
    )
    check(
        solid_count == SOLID_CELLS,
        f"solid cells: {solid_count}, expected {SOLID_CELLS}",
    )

    t_min = float(temperature[fluid].min())
    t_max = float(temperature[fluid].max())
    check(
        t_min >= 300.0 - 1e-9,
        f"min fluid temperature {t_min!r} < {300.0 - 1e-9!r}",
    )
    check(
        t_max <= 310.0 + 1e-9,
        f"max fluid temperature {t_max!r} > {310.0 + 1e-9!r}",
    )

    total = float(sum(wall_flux["totals"].values()))
    expected = float(summary["results"]["Q_total_W_per_m"])
    check_close(total, expected, 1e-9, "sum of wall totals vs Q_total_W_per_m")

    for name, payload in luts.items():
        check(
            len(payload) == LUT_BYTES,
            f"LUT {name}: {len(payload)} bytes, expected {LUT_BYTES}",
        )

    check(
        len(profiles) == len(PROFILE_X_M),
        f"profiles: {len(profiles)} sections, expected {len(PROFILE_X_M)}",
    )
    for profile, expected_x in zip(profiles, PROFILE_X_M, strict=True):
        check_close(profile["x"], expected_x, 0.0, "profile section x")
        check(
            len(profile["y"]) == NY and len(profile["T"]) == NY,
            f"profile x={profile['x']}: {len(profile['T'])} points, expected {NY}",
        )

    check_close(
        float(wall_flux["q2_max"]),
        float(max(sample["q2"] for sample in wall_flux["samples"])),
        0.0,
        "wall_flux q2_max",
    )

    return {
        "fluid_cells": float(fluid_count),
        "solid_cells": float(solid_count),
        "T_min_K": t_min,
        "T_max_K": t_max,
        "Q_wall_sum_W_per_m": total,
        "Q_total_W_per_m": expected,
        "Q_wall_diff_W_per_m": total - expected,
        "speed_max_m_per_s": speed_max,
        "q2_min_W_per_m2": float(wall_flux["q2_min"]),
        "q2_max_W_per_m2": float(wall_flux["q2_max"]),
        "T_scale_K": [grid["T_in"], grid["T_wall"]],
    }


def main() -> int:
    fields, grid, summary = load_inputs()

    fluid = fields["fluid"]
    speed = build_speed(fields["u_face"], fields["v_face"], fluid)
    speed_max = float(speed[fluid].max())

    temperature = fields["temperature"]
    filled_temperature = fill_temperature(temperature, fluid, grid["T_wall"])

    profiles = build_profiles(filled_temperature, grid["dx"], fields["cell_y"])
    wall_flux = build_wall_flux(read_wall_flux())

    luts = {
        "cividis": build_lut("cividis"),
        "inferno": build_lut("inferno"),
    }

    manifest = build_manifest(grid, summary, speed_max, wall_flux["q2_max"])

    stats = self_check(fields, grid, summary, wall_flux, profiles, speed_max, luts)

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    outputs: list[tuple[str, bytes, str]] = [
        ("manifest.json", json_bytes(manifest), "dict"),
        (
            "temperature.f32",
            f32_bytes(filled_temperature),
            str(filled_temperature.shape),
        ),
        ("fluid.u8", u8_bytes(fluid.astype(np.uint8)), str(fluid.shape)),
        ("speed.f32", f32_bytes(speed), str(speed.shape)),
        ("u_face.f32", f32_bytes(fields["u_face"]), str(fields["u_face"].shape)),
        ("v_face.f32", f32_bytes(fields["v_face"]), str(fields["v_face"].shape)),
        ("profiles.json", json_bytes(profiles), f"{len(profiles)} sections x {NY}"),
        ("wall_flux.json", json_bytes(wall_flux), f"{WALL_SAMPLES} samples"),
        ("colormap_cividis.rgba", luts["cividis"], "256x4 uint8"),
        (
            "colormap_inferno.rgba",
            luts["inferno"],
            "256x4 uint8",
        ),
    ]

    print(f"inputs : {FLOW_NPZ.relative_to(ROOT)}")
    print(f"       : {TEMPERATURE_NPZ.relative_to(ROOT)}")
    print(f"       : {SUMMARY_JSON.relative_to(ROOT)}")
    print(f"       : {WALL_FLUX_CSV.relative_to(ROOT)}")
    print(f"output : {OUT_DIR.relative_to(ROOT)}")
    print()

    written: list[tuple[Path, int, str]] = []
    for name, payload, shape in outputs:
        path = OUT_DIR / name
        size = write_bytes(path, payload)
        written.append((path, size, shape))
        print(f"{path.relative_to(ROOT)}: {size} B  [{shape}]")

    print()
    print("self-check")
    print(f"  fluid cells             : {stats['fluid_cells']:.0f}")
    print(f"  solid cells             : {stats['solid_cells']:.0f}")
    print(f"  T fluid min             : {stats['T_min_K']!r} K")
    print(f"  T fluid max             : {stats['T_max_K']!r} K")
    print(f"  T scale (contract)      : {stats['T_scale_K']}")
    print(f"  Q_wall sum              : {stats['Q_wall_sum_W_per_m']!r} W/m")
    print(f"  Q_total (summary.json)  : {stats['Q_total_W_per_m']!r} W/m")
    print(f"  |difference|            : {abs(stats['Q_wall_diff_W_per_m'])!r} W/m")
    print(f"  speed max               : {stats['speed_max_m_per_s']!r} m/s")
    print(
        f"  q2 min / max            : {stats['q2_min_W_per_m2']!r} / "
        f"{stats['q2_max_W_per_m2']!r} W/m^2"
    )
    print(
        "  wall totals (W/m)       : "
        + ", ".join(f"{side}={wall_flux['totals'][side]:.10f}" for side in WALL_SIDES)
    )
    print(
        "  LUT bytes               : "
        + ", ".join(f"{name}={len(payload)}" for name, payload in luts.items())
    )
    print(
        "  profile sections        : "
        + ", ".join(
            f"x={profile['x']:g} m ({len(profile['T'])} pts)" for profile in profiles
        )
    )
    print()
    print(f"wrote {len(written)} files, total {sum(s for _, s, _ in written)} B")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except AssertionError as error:
        print(f"SELF-CHECK FAILED: {error}", file=sys.stderr)
        sys.exit(1)
