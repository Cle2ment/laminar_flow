"""Finite-volume assembly of the steady two-dimensional energy equation.

Discretises    rho cp (u dT/dx + v dT/dy) = k (d2T/dx2 + d2T/dy2)    on the
fluid cells of a prescribed velocity field.  Solid cells receive no
unknowns; the obstacle walls enter as Dirichlet boundaries at half the grid
spacing.  Diffusion uses central differences, advection first-order
upwinding evaluated face by face from the sign of the mass flux.

With ``D_f = k A_f / delta`` the face conductance and ``C_f = rho cp u_n A_f``
the signed face advection coefficient (positive out of cell ``p``), every
internal face contributes

    A[p, p] += D + max(C, 0)      A[p, q] += -(D + max(-C, 0))
    A[q, q] += D + max(-C, 0)     A[q, p] += -(D + max(C, 0))

so the operator is face-wise antisymmetric (conservative) and the matrix an
M-matrix: all off-diagonal entries are <= 0.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from typing import Iterator

import numpy as np
import scipy.sparse as sp

from .field import FlowField

__all__ = ["Face", "LinearSystem", "assemble_system", "index_map", "iter_faces"]

_EPS = 1e-12
_NAN = float("nan")


@dataclass(frozen=True)
class Face:
    """One mesh face.

    ``p`` is the matrix row of the fluid cell on the lower-index side of the
    face (west/south cell; the only fluid cell for boundary faces) and ``q``
    the row of the fluid cell on the higher-index side, ``-1`` for boundary
    faces.  ``convection`` is the signed coefficient ``C = rho cp u_n A``
    (positive when the flux leaves ``p``); ``diffusion`` is ``D = k A / delta``
    with ``delta`` the distance to the neighbour temperature: grid spacing at
    internal faces, half spacing at Dirichlet boundaries, and 0 at the outlet
    where diffusion is suppressed.  ``side`` names the obstacle wall for
    ``kind == "wall"``.
    """

    kind: str  # "internal" | "inlet" | "outlet" | "wall" | "adiabatic"
    orientation: str  # "x" | "y"
    p: int
    q: int
    convection: float
    diffusion: float
    boundary_T: float
    area: float
    delta: float
    x: float
    y: float
    side: str | None = None  # "west" | "east" | "bottom" | "top" for walls


def index_map(field: FlowField) -> np.ndarray:
    """Map (j, i) cell indices to compressed matrix rows; -1 for solid cells."""
    idx = np.full(field.fluid.shape, -1, dtype=np.int64)
    idx[field.fluid] = np.arange(field.fluid_count)
    return idx


def iter_faces(field: FlowField) -> Iterator[Face]:
    """Yield every face of the mesh with its discrete coefficients."""
    idx = index_map(field)
    rho_cp = field.rho * field.cp
    kcond = field.k
    ny, nx = field.ny, field.nx
    fluid = field.fluid
    xc, yc = field.x, field.y
    x_faces, y_faces = field.x_faces, field.y_faces
    dx, dy = field.dx, field.dy

    # Vertical faces (u-velocity).
    for j in range(ny):
        for k in range(nx + 1):
            u = float(field.u_face[j, k])
            west = k > 0 and bool(fluid[j, k - 1])
            east = k < nx and bool(fluid[j, k])
            if west and east:
                yield Face(
                    kind="internal",
                    orientation="x",
                    p=int(idx[j, k - 1]),
                    q=int(idx[j, k]),
                    convection=rho_cp * u * dy,
                    diffusion=kcond * dy / dx,
                    boundary_T=_NAN,
                    area=dy,
                    delta=dx,
                    x=float(x_faces[k]),
                    y=float(yc[j]),
                )
            elif west or east:
                p = int(idx[j, k - 1]) if west else int(idx[j, k])
                sign = (
                    1.0 if west else -1.0
                )  # face lies east of p iff p is the west cell
                conv = sign * rho_cp * u * dy
                if west and k == nx:
                    yield Face(
                        "outlet",
                        "x",
                        p,
                        -1,
                        conv,
                        0.0,
                        _NAN,
                        dy,
                        0.0,
                        float(x_faces[k]),
                        float(yc[j]),
                    )
                elif not west and k == 0:
                    yield Face(
                        "inlet",
                        "x",
                        p,
                        -1,
                        conv,
                        kcond * dy / (0.5 * dx),
                        field.T_in,
                        dy,
                        0.5 * dx,
                        float(x_faces[k]),
                        float(yc[j]),
                    )
                else:
                    yield Face(
                        "wall",
                        "x",
                        p,
                        -1,
                        conv,
                        kcond * dy / (0.5 * dx),
                        field.T_wall,
                        dy,
                        0.5 * dx,
                        float(x_faces[k]),
                        float(yc[j]),
                        side="west" if west else "east",
                    )

    # Horizontal faces (v-velocity).
    for j in range(ny + 1):
        for i in range(nx):
            v = float(field.v_face[j, i])
            south = j > 0 and bool(fluid[j - 1, i])
            north = j < ny and bool(fluid[j, i])
            if south and north:
                yield Face(
                    kind="internal",
                    orientation="y",
                    p=int(idx[j - 1, i]),
                    q=int(idx[j, i]),
                    convection=rho_cp * v * dx,
                    diffusion=kcond * dx / dy,
                    boundary_T=_NAN,
                    area=dx,
                    delta=dy,
                    x=float(xc[i]),
                    y=float(y_faces[j]),
                )
            elif south or north:
                p = int(idx[j - 1, i]) if south else int(idx[j, i])
                sign = (
                    1.0 if south else -1.0
                )  # face lies north of p iff p is the south cell
                conv = sign * rho_cp * v * dx
                if j == 0 or j == ny:
                    # Adiabatic channel walls: no flux of any kind (the
                    # prescribed field has zero wall velocity by validation).
                    yield Face(
                        "adiabatic",
                        "y",
                        p,
                        -1,
                        conv,
                        0.0,
                        _NAN,
                        dx,
                        0.0,
                        float(xc[i]),
                        float(y_faces[j]),
                        side="bottom" if j == 0 else "top",
                    )
                else:
                    yield Face(
                        "wall",
                        "y",
                        p,
                        -1,
                        conv,
                        kcond * dx / (0.5 * dy),
                        field.T_wall,
                        dx,
                        0.5 * dy,
                        float(xc[i]),
                        float(y_faces[j]),
                        side="bottom" if south else "top",
                    )


@dataclass
class LinearSystem:
    """Compressed sparse system ``A T = b`` over the fluid unknowns."""

    matrix: sp.csr_array
    rhs: np.ndarray
    index_map: np.ndarray
    face_counts: dict[str, int]

    @property
    def n_cells(self) -> int:
        # The sparse ``shape`` type resolves unreliably from scipy's sources;
        # the assembled rhs length is exactly the number of matrix rows.
        return int(self.rhs.size)


def assemble_system(field: FlowField) -> LinearSystem:
    """Assemble ``A T = b`` from the per-face upwind/central coefficients."""
    n = field.fluid_count
    rows: list[int] = []
    cols: list[int] = []
    vals: list[float] = []
    rhs = np.zeros(n)
    counts: Counter[str] = Counter()

    for f in iter_faces(field):
        counts[f.kind] += 1
        if f.kind == "internal":
            c, d, p, q = f.convection, f.diffusion, f.p, f.q
            rows.extend((p, p, q, q))
            cols.extend((p, q, q, p))
            vals.extend(
                (
                    d + max(c, 0.0),
                    -(d + max(-c, 0.0)),
                    d + max(-c, 0.0),
                    -(d + max(c, 0.0)),
                )
            )
        elif f.kind in ("inlet", "wall"):
            # Dirichlet boundary at half the grid spacing; both the diffusive
            # and the (upwind) convective coupling to the boundary value are
            # retained.  rhs[p] += (D + max(-C, 0)) * T_boundary.
            d, c, p = f.diffusion, f.convection, f.p
            rows.append(p)
            cols.append(p)
            vals.append(d + max(c, 0.0))
            rhs[p] += (d + max(-c, 0.0)) * f.boundary_T
        elif f.kind == "outlet":
            # Zero-diffusivity outflow; backflow would need a boundary value.
            if f.convection < -_EPS:
                raise ValueError(
                    f"backflow at outlet face x={f.x:g} requires a boundary "
                    "condition this case does not define"
                )
            rows.append(f.p)
            cols.append(f.p)
            vals.append(max(f.convection, 0.0))
        elif f.kind == "adiabatic":
            if abs(f.convection) > _EPS:
                raise ValueError("penetration through an adiabatic channel wall")
            # No diffusive and no convective flux: nothing to assemble.
        else:  # pragma: no cover - defensive
            raise ValueError(f"unknown face kind {f.kind!r}")

    matrix = sp.coo_array((vals, (rows, cols)), shape=(n, n)).tocsr()
    return LinearSystem(
        matrix=matrix, rhs=rhs, index_map=index_map(field), face_counts=dict(counts)
    )
