"""Report figures for the case study (English labels, Agg backend, Python only).

Every figure is drawn on a 159 mm wide A4 text block and
exported as a 300 dpi PNG preview plus a vector PDF twin with editable
text (see :mod:`square_flow.figure_style`).  Coordinates are shown in
millimetres to keep axis numbers short, and spatial axes always preserve
the physical aspect ratio.

Data fidelity contract of this module:

- the real Cartesian grid and the solid-cell mask are never resampled;
- temperature profiles reuse :func:`temperature_profile`, the exact
  linear cell-centre interpolation used elsewhere in the project;
- all 64 obstacle-wall heat-flux records and every internal-face Peclet
  number are plotted; no outlier removal and no synthetic statistics;
- solid cells carry no unknowns and are drawn only as the grey obstacle
  patch, never as data.

Export contract (enforced by :mod:`square_flow.figure_style`): each plot
is written as ``<stem>.png`` and ``<stem>.pdf``; PNG previews use
dpi = 300, vector exports keep editable text via ``pdf.fonttype = 42``
and ``svg.fonttype = "none"``, and the sans-serif font family is
Arial / Helvetica / DejaVu Sans at 8.5-10 pt (>= 5 pt glyph floor).  No
``.svg`` twin is exported because the report embeds the PDF; the
editable-text setting would apply to one if ever requested.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, TypedDict

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt  # noqa: E402  (backend must be set first)
import numpy as np  # noqa: E402
from matplotlib.axes import Axes  # noqa: E402
from matplotlib.colors import BoundaryNorm, ListedColormap, Normalize  # noqa: E402
from matplotlib.figure import Figure  # noqa: E402
from matplotlib.patches import Patch, Rectangle  # noqa: E402

from . import figure_style as fs  # noqa: E402
from .assembly import iter_faces  # noqa: E402
from .field import FlowField  # noqa: E402
from .postprocess import WALL_SIDES  # noqa: E402

__all__ = [
    "PROFILE_X_M",
    "TEMPERATURE_ZOOM_BOUNDS_MM",
    "WallFluxSeries",
    "face_window",
    "internal_face_peclet",
    "plot_flow_mask",
    "plot_geometry",
    "plot_peclet_distribution",
    "plot_temperature_field",
    "plot_temperature_profiles",
    "plot_velocity_magnitude",
    "plot_wall_heat_flux",
    "profile_sections",
    "temperature_profile",
    "wall_flux_series",
    "write_case_figures",
]

PROFILE_X_M = (0.04, 0.06, 0.09)

# Magnified window of the temperature-field panel b: (x0, x1, y0, y1) in
# millimetres.  Panel limits, the face-index window of the displayed data and
# the dashed marker rectangle on panel a all read this single constant, and a
# regression test pins it to real face boundaries of the case grid.
TEMPERATURE_ZOOM_BOUNDS_MM = (15.0, 60.0, 5.0, 25.0)

# One colour/marker pair per downstream section, kept identical across all
# figures that compare sections (colour-vision-deficiency safe, Tol bright).
SECTION_STYLES: tuple[tuple[str, str], ...] = (
    (fs.BLUE, "o"),
    (fs.RED, "s"),
    (fs.GREEN, "^"),
)

# Obstacle walls: bottom/top nearly coincide, so they differ in *linestyle*
# as well as colour; west/east are separated by colour.  Values follow the
# Line2D property grammar; unpacked into ``plot(**kwargs)`` below.
WALL_STYLES: dict[str, dict[str, Any]] = {
    "west": {"color": fs.BLUE, "linestyle": "-", "marker": "o"},
    "east": {"color": fs.RED, "linestyle": "-", "marker": "^"},
    "bottom": {"color": fs.GREEN, "linestyle": "-", "marker": "o"},
    "top": {"color": fs.PURPLE, "linestyle": (0, (5, 2.5)), "marker": "s"},
}


class WallFluxSeries(TypedDict):
    """Sorted per-wall heat-flux samples used by plotting and tests."""

    coord_mm: np.ndarray
    q_W_per_m2: np.ndarray
    q_W_per_m: np.ndarray
    q_total_W_per_m: float


def _mm(values: object) -> np.ndarray:
    """Convert metres to millimetres for display."""
    return np.asarray(values, dtype=float) * 1e3


def _obstacle_outline(ax: Axes, field: FlowField, lw: float = 0.9) -> None:
    i0, i1, j0, j1 = field.solid_bounds
    ax.add_patch(
        Rectangle(
            (i0 * field.dx * 1e3, j0 * field.dy * 1e3),
            (i1 - i0 + 1) * field.dx * 1e3,
            (j1 - j0 + 1) * field.dy * 1e3,
            fill=False,
            edgecolor="black",
            linewidth=lw,
        )
    )


def _pcolormesh(ax: Axes, x: np.ndarray, y: np.ndarray, data: np.ndarray, **kwargs):
    """pcolormesh with exact cell edges (no device-pixel snapping) and no
    hairline seams between neighbouring cells.

    ``snap=False`` keeps the PDF geometry identical to the data grid, which
    the rendered collision audit relies on; ``edgecolors="face"`` suppresses
    antialiasing seams at cell boundaries.
    """
    return ax.pcolormesh(x, y, data, snap=False, edgecolors="face", **kwargs)


def face_window(spacing: float, lo_mm: float, hi_mm: float) -> tuple[int, int]:
    """Exact face indices for a window in millimetres (must land on faces)."""
    lo = lo_mm * 1e-3 / spacing
    hi = hi_mm * 1e-3 / spacing
    i_lo, i_hi = round(lo), round(hi)
    if abs(i_lo - lo) > 1e-9 or abs(i_hi - hi) > 1e-9:
        raise ValueError(f"window ({lo_mm}, {hi_mm}) mm does not align with faces")
    return i_lo, i_hi


def temperature_profile(
    field: FlowField, temperature: np.ndarray, x_query: float
) -> np.ndarray:
    """Linear interpolation of the temperature along y at position ``x_query``."""
    pos = x_query / field.dx - 0.5
    i0 = int(np.clip(np.floor(pos), 0, field.nx - 2))
    w = float(pos - i0)
    return (1.0 - w) * temperature[:, i0] + w * temperature[:, i0 + 1]


def profile_sections(
    field: FlowField, temperature: np.ndarray
) -> dict[float, np.ndarray]:
    """Temperature along y at every fixed downstream section (48 samples)."""
    return {
        x_query: temperature_profile(field, temperature, x_query)
        for x_query in PROFILE_X_M
    }


def wall_flux_series(records: list[dict]) -> dict[str, WallFluxSeries]:
    """Group the 64 wall-face records by side, sorted along each wall.

    ``q_total_W_per_m`` is the per-side integral ``sum q'' * area`` and
    reproduces ``EnergyBalance.q_wall`` for the same solution.
    """
    grouped: dict[str, dict[str, list[float]]] = {
        side: {"coord_mm": [], "q_W_per_m2": [], "q_W_per_m": []} for side in WALL_SIDES
    }
    for rec in records:
        side = str(rec["wall"])
        coord = rec["y_m"] if side in ("west", "east") else rec["x_m"]
        grouped[side]["coord_mm"].append(float(coord) * 1e3)
        grouped[side]["q_W_per_m2"].append(float(rec["q_W_per_m2"]))
        grouped[side]["q_W_per_m"].append(float(rec["q_W_per_m"]))
    series: dict[str, WallFluxSeries] = {}
    for side, values in grouped.items():
        coords = np.asarray(values["coord_mm"])
        order = np.argsort(coords, kind="stable")
        series[side] = WallFluxSeries(
            coord_mm=coords[order],
            q_W_per_m2=np.asarray(values["q_W_per_m2"])[order],
            q_W_per_m=np.asarray(values["q_W_per_m"])[order],
            q_total_W_per_m=float(np.asarray(values["q_W_per_m"]).sum()),
        )
    return series


def internal_face_peclet(field: FlowField) -> dict[str, np.ndarray]:
    """Cell Peclet number ``|C_f| / D_f`` of every internal face by orientation.

    Uses the same face loop and formula as
    :func:`square_flow.postprocess.max_cell_peclet`; no face is excluded.
    """
    values: dict[str, list[float]] = {"x": [], "y": []}
    for face in iter_faces(field):
        if face.kind == "internal" and face.diffusion > 0.0:
            values[face.orientation].append(abs(face.convection) / face.diffusion)
    return {key: np.asarray(vals) for key, vals in values.items()}


# --------------------------------------------------------------------------
# Figure 1: grid / solid mask
# --------------------------------------------------------------------------
def plot_flow_mask(field: FlowField, path: Path) -> None:
    """Fluid/solid cell classification on the real grid (patch legend)."""
    fs.apply_style()
    height = 54.0
    fig = plt.figure(figsize=fs.mm_size(fs.FIG_WIDTH_MM, height))
    ax = fs.add_axes_mm(fig, height, left=13, bottom=10, width=142, height=36)
    cmap = ListedColormap([fs.SOLID_FILL, fs.FLUID_FILL])
    _pcolormesh(
        ax,
        _mm(field.x_faces),
        _mm(field.y_faces),
        np.where(field.fluid, 1.0, 0.0),
        cmap=cmap,
        norm=BoundaryNorm([-0.5, 0.5, 1.5], cmap.N),
    )
    _obstacle_outline(ax, field)
    ax.set_xlim(0.0, field.L * 1e3)
    ax.set_ylim(0.0, field.H * 1e3)
    ax.set_xticks(list(np.arange(0.0, field.L * 1e3 + 0.1, 20.0)))
    ax.set_yticks((0.0, 10.0, 20.0, 30.0))
    ax.set_xlabel("x [mm]")
    ax.set_ylabel("y [mm]")
    ax.legend(
        handles=[
            Patch(facecolor=fs.FLUID_FILL, label=f"Fluid ({field.fluid_count} cells)"),
            Patch(facecolor=fs.SOLID_FILL, label=f"Solid ({field.solid_count} cells)"),
        ],
        loc="lower right",
        bbox_to_anchor=(1.0, 1.01),
        ncol=2,
        frameon=False,
        handlelength=1.2,
        borderaxespad=0.0,
        columnspacing=1.4,
    )
    fs.save_figure(fig, path)
    plt.close(fig)


# --------------------------------------------------------------------------
# Figure 2: velocity magnitude
# --------------------------------------------------------------------------
def _add_colorbar(
    fig: Figure,
    fig_height_mm: float,
    *,
    cmap: Any,
    norm: Any,
    left: float,
    bottom: float,
    width: float,
    height: float,
    ticks: list[float],
    label: str,
) -> Axes:
    """Deterministic manual colorbar: a (256, 1) pcolormesh gradient column.

    Drawing the gradient directly on the axes (instead of ``fig.colorbar``)
    keeps the exported PDF geometry exactly where the layout put it and
    allows ``snap=False`` so the collision audit sees no displaced fills.
    """
    cax = fs.add_axes_mm(
        fig, fig_height_mm, left=left, bottom=bottom, width=width, height=height
    )
    levels = np.linspace(norm.vmin, norm.vmax, 257)
    gradient = np.linspace(norm.vmin, norm.vmax, 256).reshape(-1, 1)
    _pcolormesh(cax, np.array([[0.0, 1.0]]), levels, gradient, cmap=cmap, norm=norm)
    for spine in cax.spines.values():
        spine.set_visible(True)
        spine.set_linewidth(0.7)
    cax.set_xlim(0.0, 1.0)
    cax.set_ylim(norm.vmin, norm.vmax)
    cax.set_xticks([])
    cax.yaxis.set_ticks_position("right")
    cax.yaxis.set_label_position("right")
    cax.set_yticks(ticks)
    cax.tick_params(axis="y", pad=2.0)
    cax.set_ylabel(label)
    return cax


def plot_velocity_magnitude(field: FlowField, path: Path) -> None:
    """Speed interpolated from face velocities to cell centres (display only)."""
    fs.apply_style()
    height = 50.0
    fig = plt.figure(figsize=fs.mm_size(fs.FIG_WIDTH_MM, height))
    ax = fs.add_axes_mm(fig, height, left=13, bottom=10, width=132, height=33.0)

    u_centre = 0.5 * (field.u_face[:, :-1] + field.u_face[:, 1:])
    v_centre = 0.5 * (field.v_face[:-1, :] + field.v_face[1:, :])
    speed = np.hypot(u_centre, v_centre)
    speed = np.where(field.fluid, speed, np.nan)
    speed_max = float(np.nanmax(speed))

    cmap = matplotlib.colormaps["cividis"].with_extremes(bad=fs.SOLID_FILL)
    norm = Normalize(vmin=0.0, vmax=speed_max)
    _pcolormesh(ax, _mm(field.x_faces), _mm(field.y_faces), speed, cmap=cmap, norm=norm)
    _obstacle_outline(ax, field)
    ax.set_xlim(0.0, field.L * 1e3)
    ax.set_ylim(0.0, field.H * 1e3)
    ax.set_xticks(np.arange(0.0, field.L * 1e3 + 0.1, 20.0))
    ax.set_yticks((0.0, 10.0, 20.0, 30.0))
    ax.set_xlabel("x [mm]")
    ax.set_ylabel("y [mm]")
    ax.tick_params(pad=2.5)

    cax = _add_colorbar(
        fig,
        height,
        cmap=cmap,
        norm=norm,
        left=147.5,
        bottom=10,
        width=3.2,
        height=33.0,
        ticks=list(np.arange(0.0, speed_max, 0.02)),
        label="|U| [m/s]",
    )
    cax.set_ylabel("")
    cax.set_title("|U| [m/s]", fontsize=8.5, pad=2)

    fs.save_figure(fig, path, alignment_options={"exclude_axes": [cax]})
    plt.close(fig)


# --------------------------------------------------------------------------
# Figure 3: temperature field, full domain + near-wake magnification
# --------------------------------------------------------------------------
def plot_temperature_field(
    field: FlowField, temperature: np.ndarray, path: Path
) -> None:
    """a: full fluid temperature field; b: obstacle and near-wake magnified.

    Both panels share the 300-310 K colour scale; the solid obstacle is
    masked (grey), and panel a always shows the complete domain.
    """
    fs.apply_style()
    height = 37.0
    plot_h = 20.0  # 4*plot_h + gutters + colorbar fits the 159 mm page
    fig = plt.figure(figsize=fs.mm_size(fs.FIG_WIDTH_MM, height))
    ax_a = fs.add_axes_mm(fig, height, left=13.0, bottom=10, width=80.0, height=plot_h)
    ax_b = fs.add_axes_mm(fig, height, left=100.0, bottom=10, width=45.0, height=plot_h)

    masked = np.where(field.fluid, temperature, np.nan)
    cmap = matplotlib.colormaps["cividis"].with_extremes(bad=fs.SOLID_FILL)
    norm = Normalize(vmin=field.T_in, vmax=field.T_wall)

    zoom_x0, zoom_x1, zoom_y0, zoom_y1 = TEMPERATURE_ZOOM_BOUNDS_MM
    panels = (
        (
            ax_a,
            (0.0, field.L * 1e3),
            (0.0, field.H * 1e3),
            (0.0, 30.0, 60.0, 90.0, 120.0),
            (0.0, 10.0, 20.0, 30.0),
            "a",
        ),
        (
            ax_b,
            (zoom_x0, zoom_x1),
            (zoom_y0, zoom_y1),
            (zoom_x0, 30.0, 45.0, zoom_x1),
            (zoom_y0, 15.0, zoom_y1),
            "b",
        ),
    )
    _pcolormesh(
        ax_a, _mm(field.x_faces), _mm(field.y_faces), masked, cmap=cmap, norm=norm
    )
    # Panel b magnifies the exact face-index window from TEMPERATURE_ZOOM_BOUNDS_MM;
    # the window falls on grid faces, so no cell is cut and no value is changed.
    i_lo, i_hi = face_window(field.dx, zoom_x0, zoom_x1)
    j_lo, j_hi = face_window(field.dy, zoom_y0, zoom_y1)
    _pcolormesh(
        ax_b,
        _mm(field.x_faces[i_lo : i_hi + 1]),
        _mm(field.y_faces[j_lo : j_hi + 1]),
        masked[j_lo:j_hi, i_lo:i_hi],
        cmap=cmap,
        norm=norm,
    )
    for ax, xlim, ylim, xticks, yticks, letter in panels:
        _obstacle_outline(ax, field, lw=0.8)
        ax.set_xlim(*xlim)
        ax.set_ylim(*ylim)
        ax.set_xticks(xticks)
        ax.set_yticks(yticks)
        ax.set_xlabel("x [mm]")
        ax.set_aspect("equal")
        ax.set_gid(letter)
        fs.add_panel_label(ax, letter)
    ax_a.set_ylabel("y [mm]")
    # Magnified window of panel b, marked on the full domain (same constant).
    ax_a.add_patch(
        Rectangle(
            (zoom_x0, zoom_y0),
            zoom_x1 - zoom_x0,
            zoom_y1 - zoom_y0,
            fill=False,
            edgecolor=fs.INK,
            linewidth=0.8,
            linestyle=(0, (4, 2.5)),
        )
    )

    cax = _add_colorbar(
        fig,
        height,
        cmap=cmap,
        norm=norm,
        left=146.0,
        bottom=10,
        width=3.2,
        height=plot_h,
        ticks=list(np.arange(field.T_in, field.T_wall + 0.1, 2.0)),
        label="T [K]",
    )
    cax.set_ylabel("")
    cax.set_title("T [K]", fontsize=8.5, pad=2)

    fs.save_figure(
        fig,
        path,
        alignment_options={
            "exclude_axes": [cax],
            "row_groups": [["a", "b"]],
        },
    )
    plt.close(fig)


# --------------------------------------------------------------------------
# Figure 4: downstream temperature profiles
# --------------------------------------------------------------------------
def plot_temperature_profiles(
    field: FlowField, temperature: np.ndarray, path: Path
) -> None:
    """Temperature along y at x = 40/60/90 mm: all 48 samples per section."""
    fs.apply_style()
    height = 106.0
    fig = plt.figure(figsize=fs.mm_size(fs.FIG_WIDTH_MM, height))
    ax = fs.add_axes_mm(fig, height, left=13.5, bottom=19, width=142, height=81)

    sections = profile_sections(field, temperature)
    for (x_query, series), (color, marker) in zip(
        sections.items(), SECTION_STYLES, strict=True
    ):
        ax.plot(
            _mm(field.y),
            series,
            color=color,
            marker=marker,
            markersize=2.6,
            linewidth=1.0,
            label=f"x = {x_query * 1e3:.0f} mm",
        )
    ax.axhline(
        field.T_in,
        color="0.45",
        linestyle="--",
        linewidth=0.8,
        label=f"T_in = {field.T_in:.0f} K",
    )
    ax.axhline(
        field.T_wall,
        color=fs.INK,
        linestyle=":",
        linewidth=0.8,
        label=f"T_wall = {field.T_wall:.0f} K",
    )
    ax.set_xlim(0.0, field.H * 1e3)
    ax.set_ylim(298.6, 310.5)
    ax.set_xticks(np.arange(0.0, field.H * 1e3 + 0.1, 5.0))
    ax.set_yticks(np.arange(field.T_in, field.T_wall + 0.1, 2.0))
    ax.set_xlabel("y [mm]")
    ax.set_ylabel("T [K]")
    # Legend below the axes: the two reference lines span the full width, so
    # an in-axes legend can never fully clear them (verified by the collision
    # audit on an earlier draft).
    ax.legend(
        loc="upper center",
        bbox_to_anchor=(0.5, -0.155),
        ncol=5,
        frameon=False,
        handlelength=1.7,
        columnspacing=1.1,
        borderaxespad=0.0,
    )
    fs.save_figure(fig, path)
    plt.close(fig)


# --------------------------------------------------------------------------
# Figure 5: wall heat flux on the four isothermal obstacle walls
# --------------------------------------------------------------------------
def plot_wall_heat_flux(field: FlowField, records: list[dict], path: Path) -> None:
    """All 64 local wall heat-flux samples; per-side Q' shown in the legends."""
    fs.apply_style()
    del field  # the records already carry the wall geometry
    height = 55.0  # two-legend rows need a taller top margin at 8.5 pt
    fig = plt.figure(figsize=fs.mm_size(fs.FIG_WIDTH_MM, height))
    series = wall_flux_series(records)

    vertical = fs.add_axes_mm(fig, height, left=13, bottom=10, width=70, height=33)
    for side in ("west", "east"):
        data = series[side]
        style = WALL_STYLES[side]
        vertical.plot(
            data["coord_mm"],
            data["q_W_per_m2"],
            markersize=2.8,
            linewidth=1.0,
            label=f"{side.capitalize()} (Q' = {data['q_total_W_per_m']:.2f} W/m)",
            **dict(style),
        )
    vertical.set_xlabel("y [mm]")
    vertical.set_ylabel("q\u2033 [W/m\u00b2]")
    vertical.set_xlim(9.5, 20.5)
    vertical.set_xticks((10.0, 15.0, 20.0))
    # One entry per row: at 8.5 pt a two-column legend would overrun the
    # 70 mm panel into the gutter (checked at final size).
    vertical.legend(
        loc="lower left",
        bbox_to_anchor=(0.0, 1.02),
        ncol=1,
        frameon=False,
        handlelength=1.6,
        borderaxespad=0.0,
        labelspacing=0.3,
    )
    vertical.set_gid("vertical")

    horizontal = fs.add_axes_mm(fig, height, left=89, bottom=10, width=66.5, height=33)
    for side in ("bottom", "top"):
        data = series[side]
        horizontal.plot(
            data["coord_mm"],
            data["q_W_per_m2"],
            markersize=2.8,
            linewidth=1.0,
            label=f"{side.capitalize()} (Q' = {data['q_total_W_per_m']:.2f} W/m)",
            **dict(WALL_STYLES[side]),
        )
    horizontal.set_xlabel("x [mm]")
    horizontal.set_ylabel("q\u2033 [W/m\u00b2]")
    horizontal.set_xlim(24.5, 35.5)
    horizontal.set_xticks((25.0, 30.0, 35.0))
    horizontal.legend(
        loc="lower left",
        bbox_to_anchor=(0.0, 1.02),
        ncol=1,
        frameon=False,
        handlelength=1.6,
        borderaxespad=0.0,
        labelspacing=0.3,
    )
    horizontal.set_gid("horizontal")

    fs.save_figure(
        fig, path, alignment_options={"row_groups": [["vertical", "horizontal"]]}
    )
    plt.close(fig)


# --------------------------------------------------------------------------
# Figure 6: physical model and thermal boundary conditions (schematic)
# --------------------------------------------------------------------------
def plot_geometry(field: FlowField, path: Path) -> None:
    """Schematic of channel, obstacle and thermal BCs (no data, true values).

    Shows the L x H channel with the isothermal obstacle (side B, centred at
    x_c), inlet U_in / T_in, adiabatic top/bottom walls, the zero-diffusive-
    flux outlet and T_w on the four obstacle walls.  Only geometry and
    temperatures that exist in the case definition are labelled.
    """
    fs.apply_style()
    height = 60.0
    fig = plt.figure(figsize=fs.mm_size(fs.FIG_WIDTH_MM, height))
    ax = fs.add_axes_mm(fig, height, left=2, bottom=3, width=153, height=54)
    ax.set_axis_off()
    ax.set_aspect("equal")

    L, h_ch = field.L * 1e3, field.H * 1e3
    i0, i1, j0, j1 = field.solid_bounds
    x0, x1 = i0 * field.dx * 1e3, (i1 + 1) * field.dx * 1e3
    y0, y1 = j0 * field.dy * 1e3, (j1 + 1) * field.dy * 1e3
    xc, yc = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
    band = 2.4
    wall_grey = "#5A5A5A"
    hot_edge = "#9E5A5A"

    # Adiabatic channel walls (hatched bands).
    for y_band in (-band, h_ch):
        ax.add_patch(
            Rectangle(
                (0.0, y_band),
                L,
                band,
                facecolor="white",
                edgecolor=wall_grey,
                linewidth=0.7,
                hatch="////",
            )
        )
    # Isothermal obstacle.
    ax.add_patch(
        Rectangle(
            (x0, y0),
            x1 - x0,
            y1 - y0,
            facecolor=fs.SOLID_FILL,
            edgecolor=hot_edge,
            linewidth=1.0,
        )
    )
    # Centre markers (dashed), tied to the x_c dimension above the channel.
    ax.plot(
        [xc, xc],
        [y0 + 0.5, h_ch + band],
        color="0.35",
        linewidth=0.6,
        linestyle=(0, (4, 2.5)),
    )
    ax.plot(
        [x0 + 0.6, x1 - 0.6],
        [yc, yc],
        color="white",
        linewidth=0.7,
        linestyle=(0, (3, 2)),
    )

    # Inlet / outlet arrows (flow direction only, no fabricated magnitudes).
    arrow = {
        "arrowstyle": "-|>",
        "color": fs.BLUE,
        "linewidth": 0.9,
        "mutation_scale": 8,
        "shrinkA": 0,
        "shrinkB": 0,
    }
    for y_arrow in (6.5, 13.5, 20.5):
        ax.annotate("", xy=(8.0, y_arrow), xytext=(1.5, y_arrow), arrowprops=arrow)
        ax.annotate("", xy=(119.0, y_arrow), xytext=(112.5, y_arrow), arrowprops=arrow)
    ax.text(2.0, 26.0, "U_in", fontsize=9.0, ha="left", color=fs.INK)
    ax.text(
        2.0, 3.0, f"T_in = {field.T_in:.0f} K", fontsize=8.5, ha="left", color=fs.INK
    )
    ax.text(132.0, 26.0, "Outlet", fontsize=9.0, ha="right", color=fs.INK)
    ax.text(
        132.0,
        3.0,
        "zero diffusive flux (\u2202T/\u2202n = 0)",
        fontsize=8.5,
        ha="right",
        color=fs.INK,
    )

    # Adiabatic wall callouts (inside the channel, clear of dimensions and of
    # the long outlet annotation at the lower right).
    ax.text(62.0, 27.6, "Adiabatic wall", fontsize=8.5, ha="center", color="0.30")
    ax.text(62.0, 2.4, "Adiabatic wall", fontsize=8.5, ha="center", color="0.30")

    # Isothermal wall callout with leader to the obstacle.
    ax.plot([x1 + 0.3, x1 + 1.9], [yc, yc], color=hot_edge, linewidth=0.7)
    ax.text(
        x1 + 2.6,
        yc,
        f"Isothermal obstacle\nT_w = {field.T_wall:.0f} K on all four walls",
        fontsize=8.5,
        ha="left",
        va="center",
        linespacing=1.4,
        color=fs.INK,
    )

    # Dimensions (millimetres, true case values).
    dim = {
        "arrowstyle": "<->",
        "color": "0.15",
        "linewidth": 0.7,
        "shrinkA": 0,
        "shrinkB": 0,
    }
    ax.annotate("", xy=(-4.2, 0.0), xytext=(-4.2, h_ch), arrowprops=dim)
    ax.text(
        -6.0,
        yc,
        f"H = {h_ch:.0f} mm",
        fontsize=8.5,
        rotation=90,
        rotation_mode="anchor",
        ha="center",
        va="center",
        color=fs.INK,
    )
    ax.annotate("", xy=(22.6, y0), xytext=(22.6, y1), arrowprops=dim)
    ax.text(
        22.0, y1 + 2.4, f"B = {x1 - x0:.0f} mm", fontsize=8.5, ha="right", color=fs.INK
    )
    ax.annotate(
        "", xy=(0.0, h_ch + band + 1.2), xytext=(xc, h_ch + band + 1.2), arrowprops=dim
    )
    ax.text(
        0.5 * xc,
        h_ch + band + 2.5,
        f"x_c = {xc:.0f} mm",
        fontsize=8.5,
        ha="center",
        color=fs.INK,
    )
    ax.annotate("", xy=(0.0, -6.2), xytext=(L, -6.2), arrowprops=dim)
    ax.text(0.5 * L, -8.6, f"L = {L:.0f} mm", fontsize=8.5, ha="center", color=fs.INK)

    ax.set_xlim(-8.0, 133.5)
    ax.set_ylim(-10.4, 36.8)
    fs.save_figure(fig, path)
    plt.close(fig)


# --------------------------------------------------------------------------
# Figure 7: cell Peclet number distribution over all internal faces
# --------------------------------------------------------------------------
def _histogram_edges(all_pe: np.ndarray) -> np.ndarray:
    """Shared histogram edges covering the complete distribution."""
    pe_max = float(all_pe.max()) if all_pe.size else 1.0
    edges = np.histogram_bin_edges(all_pe, bins="fd")
    if edges.size < 6 or not np.isfinite(edges).all():
        edges = np.linspace(0.0, pe_max * 1.02, 21)
    if edges.size > 61:
        edges = np.linspace(float(edges[0]), float(edges[-1]), 41)
    if edges[-1] < pe_max:
        edges[-1] = pe_max * 1.001
    return edges


def _plot_step_histogram(
    ax: Axes, counts: np.ndarray, edges: np.ndarray, color: str
) -> None:
    """Step outline of a histogram, skipping empty bins.

    Empty bins are omitted instead of being drawn down to the axis floor:
    on a log axis a zero-count bin has no finite position, and dropping the
    segment keeps the exported path inside the data area (no synthetic
    floor line, no clipping artifacts in the PDF geometry).
    """
    nonzero = np.nonzero(counts > 0)[0]
    if nonzero.size == 0:
        return
    run_start = nonzero[0]
    previous = nonzero[0]
    runs: list[tuple[int, int]] = []
    for k in nonzero[1:]:
        if k != previous + 1:
            runs.append((run_start, previous))
            run_start = k
        previous = k
    runs.append((run_start, previous))
    for start, stop in runs:
        xs: list[float] = []
        ys: list[float] = []
        for k in range(start, stop + 1):
            xs.extend((float(edges[k]), float(edges[k + 1])))
            ys.extend((float(counts[k]), float(counts[k])))
        ax.plot(
            xs,
            ys,
            color=color,
            linewidth=1.1,
            solid_capstyle="butt",
            solid_joinstyle="miter",
        )


def plot_peclet_distribution(field: FlowField, path: Path) -> None:
    """Cell Peclet number of every internal face, grouped by orientation.

    Full distributions (no outlier removal) with per-group median and
    maximum; the global maximum reproduces ``max_cell_peclet`` and supports
    the first-order-upwind numerical-diffusion discussion.
    """
    fs.apply_style()
    pe = internal_face_peclet(field)
    all_pe = np.concatenate([pe["x"], pe["y"]])
    pe_global_max = float(all_pe.max())
    edges = _histogram_edges(all_pe)
    x_span = pe_global_max * 1.06

    height = 48.0
    fig = plt.figure(figsize=fs.mm_size(fs.FIG_WIDTH_MM, height))
    panels: list[tuple[Axes, str, str, float]] = []
    for index, (key, color, left, width) in enumerate(
        (("x", fs.BLUE, 13.0, 70.0), ("y", fs.RED, 95.0, 60.0))
    ):
        ax = fs.add_axes_mm(fig, height, left=left, bottom=10, width=width, height=32)
        counts, _ = np.histogram(pe[key], bins=edges)
        # Per-panel y scale: the y-oriented faces have a single dominant
        # near-zero spike, and a shared limit would flatten panel a's shape.
        count_max = float(counts.max())
        _plot_step_histogram(ax, counts, edges, color)
        ax.set_yscale("log")
        ax.set_ylim(0.8, count_max * 3.0)
        ax.set_xlim(0.0, x_span)
        ax.set_xticks((0.0, 0.5, 1.0, 1.5))
        ax.set_xlabel("Cell Peclet number Pe = |C| / D")
        letter = "ab"[index]
        ax.set_gid(letter)
        fs.add_panel_label(ax, letter)
        # Panel sub-caption above the axes (orientation and sample count):
        # placed outside the plot area so no drawn line can cross it.
        from matplotlib.transforms import ScaledTranslation

        offset = ScaledTranslation(-2.0 / 72.0, 5.0 / 72.0, fig.dpi_scale_trans)
        ax.text(
            0.0,
            1.0,
            f"Faces normal to {key}, n = {pe[key].size:,}",
            transform=ax.transAxes + offset,
            fontsize=8.5,
            color=fs.INK,
            ha="left",
            va="bottom",
        )
        panels.append((ax, key, color, count_max))

        median = float(np.median(pe[key]))
        side_max = float(pe[key].max())
        ax.axvline(median, color=color, linestyle="--", linewidth=0.9)
        ax.axvline(side_max, color=fs.INK, linestyle="-", linewidth=0.8)
        ax.text(
            median + 0.045 * x_span,
            0.965,
            f"median {median:.2f}",
            transform=ax.get_xaxis_transform(),
            ha="left",
            va="top",
            fontsize=8.5,
            color=color,
        )
        ax.text(
            side_max - 0.045 * x_span,
            0.80,
            f"max {side_max:.4f}",
            transform=ax.get_xaxis_transform(),
            ha="right",
            va="top",
            fontsize=8.5,
            color=fs.INK,
        )

    panels[0][0].set_ylabel("Faces (count)")

    fs.save_figure(fig, path, alignment_options={"row_groups": [["a", "b"]]})
    plt.close(fig)


# --------------------------------------------------------------------------
# Convenience entry point: all report figures in one call
# --------------------------------------------------------------------------
def write_case_figures(
    field: FlowField,
    temperature: np.ndarray,
    records: list[dict],
    fig_dir: str | Path,
) -> list[Path]:
    """Write every report figure (PNG preview + vector PDF) into ``fig_dir``."""
    fig_dir = Path(fig_dir)
    fig_dir.mkdir(parents=True, exist_ok=True)
    plot_flow_mask(field, fig_dir / "flow_mask.png")
    plot_velocity_magnitude(field, fig_dir / "velocity_magnitude.png")
    plot_temperature_field(field, temperature, fig_dir / "temperature_field.png")
    plot_temperature_profiles(field, temperature, fig_dir / "temperature_profiles.png")
    plot_wall_heat_flux(field, records, fig_dir / "wall_heat_flux.png")
    plot_geometry(field, fig_dir / "geometry.png")
    plot_peclet_distribution(field, fig_dir / "peclet_distribution.png")
    return [
        fig_dir / f"{name}.{suffix}"
        for name in (
            "flow_mask",
            "velocity_magnitude",
            "temperature_field",
            "temperature_profiles",
            "wall_heat_flux",
            "geometry",
            "peclet_distribution",
        )
        for suffix in ("png", "pdf")
    ]
