"""Steady 2-D energy-equation solver on a prescribed flow field.

Finite-volume discretisation (central diffusion, first-order upwind
advection) of    rho cp (u dT/dx + v dT/dy) = k Laplacian(T)    on the fluid
cells of a rectangular channel with an isothermal square obstacle.  The flow
field is given (face velocities); no momentum or pressure equations are
solved.
"""

from .assembly import Face, LinearSystem, assemble_system, index_map, iter_faces
from .field import FlowField
from .pipeline import CaseResult, run_case
from .postprocess import (
    EnergyBalance,
    energy_balance,
    max_cell_peclet,
    wall_heat_flux_records,
)
from .solver import matrix_residual, solve_system

__version__ = "1.0.0"

__all__ = [
    "CaseResult",
    "EnergyBalance",
    "Face",
    "FlowField",
    "LinearSystem",
    "assemble_system",
    "energy_balance",
    "index_map",
    "iter_faces",
    "matrix_residual",
    "max_cell_peclet",
    "run_case",
    "solve_system",
    "wall_heat_flux_records",
    "__version__",
]
