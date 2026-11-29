"""Loading and validation of the prescribed-flow input data.

Arrays use (y, x) ordering: ``j`` indexes rows in ``y`` and ``i`` columns in
``x``.  ``u_face[j, k]`` lives on the vertical face between cells (j, k-1)
and (j, k); ``v_face[l, i]`` lives on the horizontal face between cells
(l-1, i) and (l, i).
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np

__all__ = ["FlowField"]

_TOL = 1e-12


@dataclass
class FlowField:
    """Prescribed face velocities, geometry and fluid properties.

    All heat/velocity data are per unit depth in the out-of-plane direction.
    """

    u_face: np.ndarray  # (ny, nx + 1) [m/s]
    v_face: np.ndarray  # (ny + 1, nx) [m/s]
    fluid: np.ndarray  # (ny, nx) bool, True = fluid cell (unknown temperature)
    x: np.ndarray  # (nx,) cell centre x [m]
    y: np.ndarray  # (ny,) cell centre y [m]
    dx: float  # [m]
    dy: float  # [m]
    H: float  # channel height [m]
    L: float  # channel length [m]
    D: float  # obstacle side length [m]
    rho: float  # density [kg/m^3]
    cp: float  # specific heat capacity [J/(kg K)]
    k: float  # thermal conductivity [W/(m K)]
    mu: float  # dynamic viscosity [Pa s]
    T_in: float  # inlet temperature [K]
    T_wall: float  # obstacle wall temperature [K]
    velocity_reference: float  # reference velocity [m/s]

    # ----------------------------------------------------------- geometry --
    @property
    def ny(self) -> int:
        return int(self.fluid.shape[0])

    @property
    def nx(self) -> int:
        return int(self.fluid.shape[1])

    @property
    def solid(self) -> np.ndarray:
        return ~self.fluid

    @property
    def fluid_count(self) -> int:
        return int(self.fluid.sum())

    @property
    def solid_count(self) -> int:
        return int(self.solid.sum())

    @property
    def x_faces(self) -> np.ndarray:
        return np.arange(self.nx + 1) * self.dx

    @property
    def y_faces(self) -> np.ndarray:
        return np.arange(self.ny + 1) * self.dy

    @property
    def solid_bounds(self) -> tuple[int, int, int, int]:
        """Inclusive index bounds ``(i0, i1, j0, j1)`` of the solid block."""
        bounds = self._solid_bounds_checked(self.fluid)
        if bounds is None:
            raise ValueError("no solid cells present")
        return bounds

    # ------------------------------------------------------------ loaders --
    @classmethod
    def from_npz(cls, path: str | Path) -> "FlowField":
        """Load and fully validate an input file of the shipped format."""
        data = np.load(Path(path))
        return cls.from_arrays(
            u_face=data["u_face"],
            v_face=data["v_face"],
            fluid=data["fluid"].astype(bool),
            x=data["x"],
            y=data["y"],
            dx=float(data["dx"]),
            dy=float(data["dy"]),
            H=float(data["H"]),
            L=float(data["L"]),
            D=float(data["D"]),
            rho=float(data["rho"]),
            cp=float(data["cp"]),
            k=float(data["k"]),
            mu=float(data["mu"]),
            T_in=float(data["T_in"]),
            T_wall=float(data["T_wall"]),
            velocity_reference=float(data["velocity_reference"]),
            validation="full",
        )

    @classmethod
    def from_arrays(
        cls,
        *,
        u_face: np.ndarray,
        v_face: np.ndarray,
        fluid: np.ndarray,
        x: np.ndarray,
        y: np.ndarray,
        dx: float,
        dy: float,
        H: float,
        L: float,
        D: float,
        rho: float,
        cp: float,
        k: float,
        mu: float,
        T_in: float,
        T_wall: float,
        velocity_reference: float,
        validation: str = "structural",
    ) -> "FlowField":
        """Build a field from arrays.

        ``validation="structural"`` checks shapes and geometric consistency;
        ``validation="full"`` additionally checks the physical admissibility
        of the prescribed flow (impermeable walls, no outlet backflow,
        discrete mass conservation).
        """
        u_face = np.asarray(u_face, dtype=float)
        v_face = np.asarray(v_face, dtype=float)
        fluid = np.asarray(fluid, dtype=bool)
        x = np.asarray(x, dtype=float)
        y = np.asarray(y, dtype=float)
        ny, nx = fluid.shape

        if u_face.shape != (ny, nx + 1):
            raise ValueError(f"u_face shape {u_face.shape} != {(ny, nx + 1)}")
        if v_face.shape != (ny + 1, nx):
            raise ValueError(f"v_face shape {v_face.shape} != {(ny + 1, nx)}")
        if x.shape != (nx,) or y.shape != (ny,):
            raise ValueError("x/y must hold the cell-centre coordinates")
        for name, value in (
            ("dx", dx),
            ("dy", dy),
            ("H", H),
            ("L", L),
            ("D", D),
            ("rho", rho),
            ("cp", cp),
            ("k", k),
            ("mu", mu),
        ):
            if value <= 0:
                raise ValueError(f"{name} must be positive, got {value}")
        if not np.allclose(x, (np.arange(nx) + 0.5) * dx, rtol=0.0, atol=_TOL):
            raise ValueError("x must equal (i + 1/2) * dx")
        if not np.allclose(y, (np.arange(ny) + 0.5) * dy, rtol=0.0, atol=_TOL):
            raise ValueError("y must equal (j + 1/2) * dy")
        if abs(H - ny * dy) > _TOL or abs(L - nx * dx) > _TOL:
            raise ValueError("H/L must equal ny*dy / nx*dx")

        if (~fluid).any():
            cls._solid_bounds_checked(fluid)

        if validation == "full":
            cls._validate_flow(u_face, v_face, fluid, dx, dy, D)

        return cls(
            u_face=u_face,
            v_face=v_face,
            fluid=fluid,
            x=x,
            y=y,
            dx=dx,
            dy=dy,
            H=H,
            L=L,
            D=D,
            rho=rho,
            cp=cp,
            k=k,
            mu=mu,
            T_in=T_in,
            T_wall=T_wall,
            velocity_reference=velocity_reference,
        )

    # ---------------------------------------------------------- internals --
    @staticmethod
    def _solid_bounds_checked(fluid: np.ndarray) -> tuple[int, int, int, int] | None:
        """Inclusive bounds ``(i0, i1, j0, j1)`` of the solid block, or None."""
        solid = ~fluid
        js, isl = np.nonzero(solid)
        if js.size == 0:
            return None
        i0, i1 = int(isl.min()), int(isl.max())
        j0, j1 = int(js.min()), int(js.max())
        if int(solid[j0 : j1 + 1, i0 : i1 + 1].sum()) != (j1 - j0 + 1) * (i1 - i0 + 1):
            raise ValueError("solid region is not a single rectangular block")
        return i0, i1, j0, j1

    @staticmethod
    def _validate_flow(
        u_face: np.ndarray,
        v_face: np.ndarray,
        fluid: np.ndarray,
        dx: float,
        dy: float,
        d_obs: float,
    ) -> None:
        ny, nx = fluid.shape
        bounds = FlowField._solid_bounds_checked(fluid)
        if bounds is not None:
            i0, i1, j0, j1 = bounds
            if (
                abs((i1 - i0 + 1) * dx - d_obs) > _TOL
                or abs((j1 - j0 + 1) * dy - d_obs) > _TOL
            ):
                raise ValueError("solid block extent does not match obstacle side D")
        if not (u_face[:, 0] > 0).all():
            raise ValueError("inlet velocity must be strictly positive (inflow)")
        if not (u_face[:, nx] > 0).all():
            raise ValueError(
                "backflow at the outlet is not supported by this case setup; "
                "all outlet face velocities must be positive"
            )
        if bounds is not None:
            i0, i1, j0, j1 = bounds
            if (
                max(
                    abs(u_face[j0 : j1 + 1, i0]).max(),
                    abs(u_face[j0 : j1 + 1, i1 + 1]).max(),
                )
                > _TOL
            ):
                raise ValueError("penetration through the obstacle vertical walls")
            if (
                max(
                    abs(v_face[j0, i0 : i1 + 1]).max(),
                    abs(v_face[j1 + 1, i0 : i1 + 1]).max(),
                )
                > _TOL
            ):
                raise ValueError("penetration through the obstacle horizontal walls")
        if max(abs(v_face[0, :]).max(), abs(v_face[ny, :]).max()) > _TOL:
            raise ValueError("penetration through the adiabatic channel walls")
        div = u_face[:, 1:] - u_face[:, :-1] + v_face[1:, :] - v_face[:-1, :]
        if float(np.abs(div * fluid).max()) > 1e-12:
            raise ValueError(
                "prescribed flow is not divergence-free on the fluid cells"
            )
