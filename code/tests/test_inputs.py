"""Validation of the shipped input data (shapes, mask, geometry, flow admissibility)."""

import numpy as np
import pytest

from conftest import DATA_PATH


@pytest.fixture(scope="module")
def data():
    return dict(np.load(DATA_PATH))


def test_array_shapes(data):
    assert data["u_face"].shape == (48, 193)
    assert data["v_face"].shape == (49, 192)
    assert data["fluid"].shape == (48, 192)
    assert data["x"].shape == (192,)
    assert data["y"].shape == (48,)


def test_cell_counts_and_mask(data):
    fluid = data["fluid"].astype(bool)
    assert fluid.sum() == 8960
    assert (~fluid).sum() == 256


def test_solid_geometry(data):
    fluid = data["fluid"].astype(bool)
    solid = ~fluid
    js, isl = np.nonzero(solid)
    assert (js.min(), js.max()) == (16, 31)
    assert (isl.min(), isl.max()) == (40, 55)
    dx, dy = float(data["dx"]), float(data["dy"])
    x_faces = np.arange(193) * dx
    y_faces = np.arange(49) * dy
    assert x_faces[40] == pytest.approx(0.025, abs=1e-12)
    assert x_faces[56] == pytest.approx(0.035, abs=1e-12)
    assert y_faces[16] == pytest.approx(0.010, abs=1e-12)
    assert y_faces[32] == pytest.approx(0.020, abs=1e-12)


def test_scalars(data):
    assert float(data["dx"]) == pytest.approx(0.000625)
    assert float(data["dy"]) == pytest.approx(0.000625)
    assert float(data["H"]) == pytest.approx(0.03)
    assert float(data["L"]) == pytest.approx(0.12)
    assert float(data["D"]) == pytest.approx(0.01)
    assert float(data["rho"]) == pytest.approx(1.2)
    assert float(data["cp"]) == pytest.approx(1005.0)
    assert float(data["k"]) == pytest.approx(0.026)
    assert float(data["mu"]) == pytest.approx(1.8e-5)
    assert float(data["T_in"]) == pytest.approx(300.0)
    assert float(data["T_wall"]) == pytest.approx(310.0)


def test_boundary_velocities(data):
    """Inlet/outlet strictly positive; obstacle and channel walls impermeable."""
    u_face, v_face = data["u_face"], data["v_face"]
    assert (u_face[:, 0] > 0).all()
    assert (u_face[:, 192] > 0).all()
    assert np.abs(u_face[16:32, [40, 56]]).max() == 0.0
    assert np.abs(v_face[[16, 32], 40:56]).max() == 0.0
    assert np.abs(v_face[[0, 48], :]).max() == 0.0


def test_mass_conservation(data):
    """Face velocities must be discretely divergence-free on the fluid cells."""
    u_face, v_face, fluid = data["u_face"], data["v_face"], data["fluid"].astype(bool)
    div = u_face[:, 1:] - u_face[:, :-1] + v_face[1:, :] - v_face[:-1, :]
    assert np.abs(div * fluid).max() < 1e-12


def test_interior_recirculation_exists(data):
    """The prescribed field contains backflow in the interior; upwinding must
    therefore be applied per face from the sign of the flux (not per boundary)."""
    assert (data["u_face"] < 0).any() or (data["v_face"] < 0).any()
