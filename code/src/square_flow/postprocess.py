"""Physical post-processing: wall heat fluxes, global energy balance, cell Peclet number.

All heat rates are per unit depth in the out-of-plane direction and positive
when transferred *into* the fluid.  The global balance reads

    R_E = Q_wall + Q_in_conv + Q_in_diff - Q_out_conv

which vanishes for the exact solution of the assembled system because every
internal face cancels between its two cells (antisymmetric assembly) and
each boundary face contributes exactly the flux used in its equation.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .assembly import Face, iter_faces
from .field import FlowField

__all__ = [
    "EnergyBalance",
    "WALL_SIDES",
    "energy_balance",
    "max_cell_peclet",
    "wall_heat_flux_records",
]

WALL_SIDES = ("west", "east", "bottom", "top")


@dataclass(frozen=True)
class EnergyBalance:
    """Global energy balance of the fluid domain [W/m]."""

    q_wall: dict[str, float]  # per obstacle wall, into the fluid
    q_wall_total: float
    q_in_convection: float  # enthalpy inflow at T_in through the inlet
    q_in_diffusion: float  # conduction through the inlet at half-grid distance
    q_out_convection: float  # enthalpy outflow through the outlet

    @property
    def residual(self) -> float:
        """R_E = Q_wall + Q_in_conv + Q_in_diff - Q_out_conv [W/m]."""
        return (
            self.q_wall_total
            + self.q_in_convection
            + self.q_in_diffusion
            - self.q_out_convection
        )

    @property
    def relative(self) -> float:
        """R_E normalised by the sum of absolute values of the four balance terms."""
        denom = (
            abs(self.q_wall_total)
            + abs(self.q_in_convection)
            + abs(self.q_in_diffusion)
            + abs(self.q_out_convection)
        )
        return self.residual / denom


def _wall_side(face: Face) -> str:
    """Obstacle side of a wall face; wall faces always carry this label."""
    if face.side is None:
        raise ValueError(
            f"{face.kind} face at x={face.x:g}, y={face.y:g} has no wall side"
        )
    return face.side


def _wall_influx(face: Face, t_p: float) -> float:
    """Heat into the fluid across a Dirichlet boundary face [W/m]."""
    return (
        face.diffusion * (face.boundary_T - t_p)
        + max(-face.convection, 0.0) * face.boundary_T
        - max(face.convection, 0.0) * t_p
    )


def energy_balance(field: FlowField, t_flat: np.ndarray) -> EnergyBalance:
    """Evaluate the global energy balance from the nodal solution ``t_flat``.

    ``t_flat`` holds one temperature per fluid cell in the order of
    :func:`square_flow.assembly.index_map`.
    """
    q_wall = {side: 0.0 for side in WALL_SIDES}
    q_in_conv = 0.0
    q_in_diff = 0.0
    q_out_conv = 0.0

    for f in iter_faces(field):
        if f.kind == "inlet":
            q_in_conv += max(-f.convection, 0.0) * f.boundary_T
            q_in_diff += f.diffusion * (f.boundary_T - t_flat[f.p])
        elif f.kind == "outlet":
            q_out_conv += max(f.convection, 0.0) * t_flat[f.p]
        elif f.kind == "wall":
            q_wall[_wall_side(f)] += _wall_influx(f, t_flat[f.p])

    total = sum(q_wall.values())
    return EnergyBalance(
        q_wall=q_wall,
        q_wall_total=total,
        q_in_convection=q_in_conv,
        q_in_diffusion=q_in_diff,
        q_out_convection=q_out_conv,
    )


def wall_heat_flux_records(field: FlowField, t_flat: np.ndarray) -> list[dict]:
    """Per-face local wall heat flux for the four obstacle walls.

    Returns one record per wall face with the face-centre position, the local
    flux ``q'' [W/m^2]`` and the face contribution ``q'' * area [W/m]``.
    """
    records: list[dict] = []
    for f in iter_faces(field):
        if f.kind != "wall":
            continue
        influx = _wall_influx(f, t_flat[f.p])
        records.append(
            {
                "wall": _wall_side(f),
                "x_m": f.x,
                "y_m": f.y,
                "area_m": f.area,
                "q_W_per_m2": influx / f.area,
                "q_W_per_m": influx,
            }
        )
    return records


def max_cell_peclet(field: FlowField) -> float:
    """Largest cell Peclet number over internal faces, ``|C_f| / D_f``.

    Equals ``rho cp |u_n| delta / k`` and measures the local strength of
    advection relative to diffusion at the grid scale.
    """
    pe_max = 0.0
    for f in iter_faces(field):
        if f.kind == "internal" and f.diffusion > 0.0:
            pe_max = max(pe_max, abs(f.convection) / f.diffusion)
    return pe_max
