"""Matplotlib figures for the case report (English labels, Agg backend).

Velocity magnitudes are interpolated from face velocities to cell centres for
display only; the discretisation itself always uses the face velocities.
"""

from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt  # noqa: E402  (backend must be set first)
import numpy as np  # noqa: E402
from matplotlib.colors import BoundaryNorm, ListedColormap  # noqa: E402
from matplotlib.patches import Rectangle  # noqa: E402

from .field import FlowField  # noqa: E402

__all__ = [
    "plot_flow_mask",
    "plot_temperature_field",
    "plot_temperature_profiles",
    "plot_velocity_magnitude",
    "plot_wall_heat_flux",
]

PROFILE_X_M = (0.04, 0.06, 0.09)


def _obstacle_patch(field: FlowField) -> Rectangle:
    i0, i1, j0, j1 = field.solid_bounds
    return Rectangle(
        (i0 * field.dx, j0 * field.dy),
        (i1 - i0 + 1) * field.dx,
        (j1 - j0 + 1) * field.dy,
        fill=False,
        edgecolor="black",
        linewidth=1.2,
    )


def _finish(fig, ax, path: Path, obstacle: bool, field: FlowField | None) -> None:
    if obstacle and field is not None:
        ax.add_patch(_obstacle_patch(field))
    ax.set_xlabel("x [m]")
    ax.set_ylabel("y [m]")
    ax.set_aspect("equal")
    fig.tight_layout()
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)


def plot_flow_mask(field: FlowField, path: Path) -> None:
    """Fluid/solid cell classification on the computational grid."""
    data = np.where(field.fluid, 1.0, 0.0)
    cmap = ListedColormap(["#c8c8c8", "#9ecae1"])
    norm = BoundaryNorm([-0.5, 0.5, 1.5], cmap.N)
    fig, ax = plt.subplots(figsize=(10.0, 3.4))
    mesh = ax.pcolormesh(field.x_faces, field.y_faces, data, cmap=cmap, norm=norm)
    bar = fig.colorbar(mesh, ax=ax, ticks=[0.25, 0.75], fraction=0.035)
    bar.ax.set_yticklabels(["solid", "fluid"])
    ax.set_title("Computational grid and solid obstacle")
    _finish(fig, ax, path, obstacle=True, field=field)


def plot_velocity_magnitude(field: FlowField, path: Path) -> None:
    """Speed interpolated from face velocities to cell centres (display only)."""
    u_centre = 0.5 * (field.u_face[:, :-1] + field.u_face[:, 1:])
    v_centre = 0.5 * (field.v_face[:-1, :] + field.v_face[1:, :])
    speed = np.hypot(u_centre, v_centre)
    speed = np.where(field.fluid, speed, np.nan)
    fig, ax = plt.subplots(figsize=(10.0, 3.4))
    mesh = ax.pcolormesh(field.x_faces, field.y_faces, speed, cmap="viridis")
    bar = fig.colorbar(mesh, ax=ax, fraction=0.035)
    bar.set_label("|U| [m/s]")
    ax.set_title("Velocity magnitude (cell-centre display of face velocities)")
    _finish(fig, ax, path, obstacle=True, field=field)


def plot_temperature_field(
    field: FlowField, temperature: np.ndarray, path: Path
) -> None:
    """Fluid temperature field; solid cells are masked out."""
    masked = np.where(field.fluid, temperature, np.nan)
    fig, ax = plt.subplots(figsize=(10.0, 3.4))
    mesh = ax.pcolormesh(
        field.x_faces,
        field.y_faces,
        masked,
        cmap="inferno",
        vmin=field.T_in,
        vmax=field.T_wall,
    )
    bar = fig.colorbar(mesh, ax=ax, fraction=0.035)
    bar.set_label("T [K]")
    ax.set_title("Temperature field (isothermal obstacle masked)")
    _finish(fig, ax, path, obstacle=True, field=field)


def temperature_profile(
    field: FlowField, temperature: np.ndarray, x_query: float
) -> np.ndarray:
    """Linear interpolation of the temperature along y at position ``x_query``."""
    pos = x_query / field.dx - 0.5
    i0 = int(np.clip(np.floor(pos), 0, field.nx - 2))
    w = float(pos - i0)
    return (1.0 - w) * temperature[:, i0] + w * temperature[:, i0 + 1]


def plot_temperature_profiles(
    field: FlowField, temperature: np.ndarray, path: Path
) -> None:
    """Temperature profiles at fixed downstream sections (solid cells -> gaps)."""
    fig, ax = plt.subplots(figsize=(7.0, 4.5))
    for x_query in PROFILE_X_M:
        ax.plot(
            field.y,
            temperature_profile(field, temperature, x_query),
            marker="o",
            markersize=3,
            label=f"x = {x_query:.2f} m",
        )
    ax.axhline(field.T_in, color="grey", linestyle="--", linewidth=0.8, label="T_in")
    ax.axhline(
        field.T_wall, color="black", linestyle=":", linewidth=0.8, label="T_wall"
    )
    ax.set_xlabel("y [m]")
    ax.set_ylabel("T [K]")
    ax.set_ylim(field.T_in - 0.5, field.T_wall + 0.5)
    ax.set_title("Temperature profiles at downstream sections")
    ax.legend()
    fig.tight_layout()
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)


def plot_wall_heat_flux(field: FlowField, records: list[dict], path: Path) -> None:
    """Local wall heat flux on the four obstacle walls."""
    by_side: dict[str, tuple[list[float], list[float]]] = {
        side: ([], []) for side in ("west", "east", "bottom", "top")
    }
    for rec in records:
        coord = rec["y_m"] if rec["wall"] in ("west", "east") else rec["x_m"]
        by_side[rec["wall"]][0].append(coord)
        by_side[rec["wall"]][1].append(rec["q_W_per_m2"])

    fig, (ax_v, ax_h) = plt.subplots(1, 2, figsize=(10.0, 4.2))
    for side in ("west", "east"):
        x, q = by_side[side]
        ax_v.plot(x, q, marker="o", markersize=3, label=f"{side} wall")
    ax_v.set_xlabel("y [m]")
    ax_v.set_ylabel("q'' [W/m$^2$]")
    ax_v.set_title("Vertical obstacle walls")
    ax_v.legend()
    for side in ("bottom", "top"):
        x, q = by_side[side]
        ax_h.plot(x, q, marker="o", markersize=3, label=f"{side} wall")
    ax_h.set_xlabel("x [m]")
    ax_h.set_ylabel("q'' [W/m$^2$]")
    ax_h.set_title("Horizontal obstacle walls")
    ax_h.legend()
    fig.tight_layout()
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)
