"""Shared publication style for the report figures.

Layout contract: natural figure width equals the report text width
(159 mm A4 text width); PNG previews are rasterised at 300 dpi and each figure also
exports a vector PDF twin with editable TrueType text
(``pdf.fonttype = 42``).  All in-figure text is English, Arial (with a
DejaVu Sans fallback) at 8.5-10 pt so every rendered glyph stays above
the 5 pt floor.

The render-time multi-panel alignment gate is imported lazily: it is
active only when the QA environment puts the audit scripts on
``PYTHONPATH``.  A plain ``square-flow`` run therefore never depends on
external QA tooling, while QA runs still enforce and record panel
alignment.
"""

from __future__ import annotations

import importlib
from collections.abc import Mapping
from pathlib import Path
from typing import Any

import matplotlib as mpl
from matplotlib.axes import Axes
from matplotlib.figure import Figure

MM_PER_INCH = 25.4
FIG_WIDTH_MM = 159.0  # A4 text width: 210 - 27 - 24 mm
PNG_DPI = 300

# Paul Tol "bright" categorical palette: colour-vision-deficiency safe,
# deliberately restrained so line/marker families read without hue noise.
BLUE = "#4477AA"
CYAN = "#66CCEE"
GREEN = "#228833"
YELLOW = "#CCBB44"
RED = "#EE6677"
PURPLE = "#AA3377"
GREY = "#BBBBBB"
SOLID_FILL = "#B7B7B7"  # solid cells / isothermal obstacle body
FLUID_FILL = "#DCE6F1"  # fluid cells in the mask figure
INK = "#1A1A1A"

__all__ = [
    "BLUE",
    "CYAN",
    "FIG_WIDTH_MM",
    "FLUID_FILL",
    "GREEN",
    "GREY",
    "INK",
    "MM_PER_INCH",
    "PNG_DPI",
    "PURPLE",
    "RED",
    "SOLID_FILL",
    "YELLOW",
    "add_panel_label",
    "add_axes_mm",
    "apply_style",
    "mm_size",
    "save_figure",
]


def apply_style() -> None:
    """Apply the shared rcParams (idempotent; call before building figures)."""
    mpl.rcParams.update(
        {
            "font.family": "sans-serif",
            "font.sans-serif": ["Arial", "Helvetica", "DejaVu Sans"],
            "font.size": 9.0,
            "axes.labelsize": 9.0,
            "xtick.labelsize": 8.5,
            "ytick.labelsize": 8.5,
            "legend.fontsize": 8.5,
            "pdf.fonttype": 42,
            "ps.fonttype": 42,
            "svg.fonttype": "none",
            "axes.spines.top": False,
            "axes.spines.right": False,
            "axes.linewidth": 0.7,
            "xtick.major.width": 0.7,
            "ytick.major.width": 0.7,
            "xtick.major.size": 2.6,
            "ytick.major.size": 2.6,
            "legend.frameon": False,
            "savefig.facecolor": "white",
        }
    )


def mm_size(width_mm: float, height_mm: float) -> tuple[float, float]:
    """Figure size in inches for a width/height given in millimetres."""
    return width_mm / MM_PER_INCH, height_mm / MM_PER_INCH


def add_axes_mm(
    fig: Figure,
    fig_height_mm: float,
    *,
    left: float,
    bottom: float,
    width: float,
    height: float,
) -> Axes:
    """Add axes positioned in millimetre page coordinates (origin bottom-left)."""
    return fig.add_axes(
        (
            left / FIG_WIDTH_MM,
            bottom / fig_height_mm,
            width / FIG_WIDTH_MM,
            height / fig_height_mm,
        )
    )


def add_panel_label(
    ax: Axes,
    letter: str,
    *,
    x_offset_pt: float = -11.0,
    y_offset_pt: float = 5.0,
    fontsize: float = 10.0,
) -> None:
    """Bold lowercase panel letter anchored at the axes top-left corner.

    The offset is a fixed physical displacement from the corner, so labels
    of differently sized panels share one baseline (audited by the
    render-time alignment gate).
    """
    from matplotlib.transforms import ScaledTranslation

    offset = ScaledTranslation(
        x_offset_pt / 72.0, y_offset_pt / 72.0, ax.figure.dpi_scale_trans
    )
    ax.text(
        0.0,
        1.0,
        letter,
        transform=ax.transAxes + offset,
        fontsize=fontsize,
        fontweight="bold",
        color="black",
        ha="left",
        va="bottom",
    )


def _alignment_gate() -> Any | None:
    """Return the QA alignment gate when the audit scripts are importable."""
    try:
        module = importlib.import_module("audit_panel_alignment")
    except ImportError:
        return None
    return getattr(module, "require_matplotlib_panel_alignment", None)


def save_figure(
    fig: Figure,
    png_path: str | Path,
    *,
    alignment_options: Mapping[str, Any] | None = None,
    png_dpi: int = PNG_DPI,
) -> dict[str, Any]:
    """Export the 300 dpi PNG preview and the vector PDF twin.

    When the QA alignment gate is importable (QA runs set ``PYTHONPATH``),
    it is executed after the final layout draw and its JSON report plus
    overlay are written into ``<figures>/qa/``; otherwise the gate is
    skipped so that plain ``square-flow`` runs need no external tooling.
    """
    png = Path(png_path)
    if png.suffix.lower() != ".png":
        png = png.with_suffix(".png")
    pdf = png.with_suffix(".pdf")
    gate = _alignment_gate()
    verdict = "skipped (audit_panel_alignment not on PYTHONPATH)"
    if gate is not None:
        qa_dir = png.parent / "qa"
        qa_dir.mkdir(parents=True, exist_ok=True)
        report = gate(
            fig,
            json_out=str(qa_dir / f"{png.stem}.alignment.json"),
            overlay_svg=str(qa_dir / f"{png.stem}.alignment.svg"),
            tolerance_pt=1.5,
            gutter_tolerance_pt=1.5,
            strict=True,
            **dict(alignment_options or {}),
        )
        verdict = str(report.get("verdict", "unknown"))
    fig.savefig(png, dpi=png_dpi)
    fig.savefig(pdf)
    return {"png": png, "pdf": pdf, "alignment": verdict}
