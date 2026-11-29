"""Shared fixtures and synthetic-field construction for the test suite."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pytest

from square_flow.field import FlowField

CODE_DIR = Path(__file__).resolve().parents[1]
DATA_PATH = CODE_DIR / "data" / "given_flow_distribution.npz"


def make_field(
    *,
    nx: int = 6,
    ny: int = 1,
    u: float = 2.0,
    v: float = 0.0,
    solid: tuple[int, int, int, int] | None = None,
    dx: float = 1e-3,
    dy: float = 1e-3,
    validation: str = "structural",
    **scalars: Any,
) -> FlowField:
    """Build a synthetic FlowField with uniform face velocities.

    A solid block (given as inclusive bounds ``(i0, i1, j0, j1)``) gets zero
    velocity on all its faces.  Synthetic obstacle fields are not exactly
    divergence-free at the block corners, so they use
    ``validation="structural"``; solid-free uniform fields pass the full
    physical validation.
    """
    u_face = np.full((ny, nx + 1), float(u))
    v_face = np.full((ny + 1, nx), float(v))
    fluid = np.ones((ny, nx), dtype=bool)
    if solid is not None:
        i0, i1, j0, j1 = solid
        fluid[j0 : j1 + 1, i0 : i1 + 1] = False
        u_face[j0 : j1 + 1, i0] = 0.0
        u_face[j0 : j1 + 1, i1 + 1] = 0.0
        v_face[j0, i0 : i1 + 1] = 0.0
        v_face[j1 + 1, i0 : i1 + 1] = 0.0
    params: dict[str, Any] = dict(
        u_face=u_face,
        v_face=v_face,
        fluid=fluid,
        x=(np.arange(nx) + 0.5) * dx,
        y=(np.arange(ny) + 0.5) * dy,
        dx=dx,
        dy=dy,
        H=ny * dy,
        L=nx * dx,
        D=0.01,
        rho=1.2,
        cp=1005.0,
        k=0.026,
        mu=1.8e-5,
        T_in=300.0,
        T_wall=310.0,
        velocity_reference=0.03,
    )
    params.update(scalars)
    return FlowField.from_arrays(validation=validation, **params)


@pytest.fixture(scope="session")
def field() -> FlowField:
    """The real input data, fully validated."""
    return FlowField.from_npz(DATA_PATH)


@pytest.fixture(scope="session")
def real_case(tmp_path_factory):
    """Run the full real-data case once per session into a temporary directory."""
    from square_flow.pipeline import run_case

    out_dir = tmp_path_factory.mktemp("outputs")
    case = run_case(DATA_PATH, out_dir, figures=True)
    return case, out_dir
