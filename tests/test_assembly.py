"""Assembly-coefficient tests on small synthetic grids.

Grid spacing dx = dy = 1e-3, so for a face with area A:
  internal conductance  D = k * A / d           (d = grid spacing)
  Dirichlet conductance D = k * A / (d/2) = 2 k A / d   (half-grid distance)
  advection             C = rho cp * u_n * A
"""

import numpy as np
import pytest
import scipy.sparse as sp

from conftest import make_field
from square_flow.assembly import assemble_system, index_map, iter_faces


def _dense(field):
    return assemble_system(field).matrix.toarray()


def test_internal_face_upwind_and_diffusion_direction():
    """Rightward flow: west neighbour enters with D + C (upwind), east with D."""
    field = make_field(nx=5, ny=1, u=2.0)
    m = _dense(field)
    d_int = field.k * field.dy / field.dx  # k A / d
    c_adv = field.rho * field.cp * 2.0 * field.dy  # rho cp u A
    p = 2  # interior cell, away from inlet/outlet

    assert m[p, p + 1] == pytest.approx(-d_int)  # downwind: diffusion only
    assert m[p, p - 1] == pytest.approx(
        -(d_int + c_adv)
    )  # upwind: diffusion + advection
    assert m[p, p] == pytest.approx(d_int + d_int + c_adv)  # D(west) + (D + C)(east)

    # Face-wise antisymmetry of the conservative pair.
    assert abs(m[p, p - 1]) + abs(m[p - 1, p]) == pytest.approx(2 * d_int + c_adv)


def test_upwind_follows_flow_sign():
    """Leftward flow flips the upwind direction (per-face signed advection)."""
    field = make_field(nx=5, ny=1, u=-2.0)
    field.u_face[:, -1] = 2.0  # keep the outlet outflow; interior faces are negative
    m = _dense(field)
    d_int = field.k * field.dy / field.dx
    c_adv = field.rho * field.cp * 2.0 * field.dy
    p = 2

    assert m[p, p + 1] == pytest.approx(-(d_int + c_adv))  # now upwind is east
    assert m[p, p - 1] == pytest.approx(-d_int)
    assert m[p, p] == pytest.approx(d_int + d_int + c_adv)


def test_internal_conductance_is_k_a_over_d():
    """Explicit check D = kA/d on an internal face of the real geometry scale."""
    field = make_field(nx=5, ny=3, u=2.0)
    faces = [f for f in iter_faces(field) if f.kind == "internal"]
    assert faces
    for f in faces:
        expected = field.k * f.area / (field.dx if f.orientation == "x" else field.dy)
        assert f.diffusion == pytest.approx(expected)


def test_inlet_dirichlet_keeps_convection_and_diffusion():
    """Inlet b-term = (D_half + |C|) * T_in: half-grid diffusion AND upwind convection."""
    field = make_field(nx=5, ny=1, u=2.0)
    ls = assemble_system(field)
    m = ls.matrix.toarray()
    d_half = field.k * field.dy / (0.5 * field.dx)  # = 2 k A / d
    d_int = field.k * field.dy / field.dx
    c_adv = field.rho * field.cp * 2.0 * field.dy

    assert m[0, 0] == pytest.approx(
        d_half + d_int + c_adv
    )  # inlet diffusion + east face (D + C)
    assert ls.rhs[0] == pytest.approx((d_half + c_adv) * field.T_in)


def test_outlet_zero_diffusion_positive_outflow():
    """Outlet adds only max(C, 0) to the diagonal, no conductance, no rhs."""
    field = make_field(nx=5, ny=1, u=2.0)
    ls = assemble_system(field)
    m = ls.matrix.toarray()
    d_int = field.k * field.dy / field.dx
    c_adv = field.rho * field.cp * 2.0 * field.dy
    last = 4

    assert m[last, last] == pytest.approx(
        d_int + c_adv
    )  # west face D + outlet C, no D_half
    assert ls.rhs[last] == pytest.approx(0.0)


def test_outlet_backflow_rejected():
    """Outflow at the outlet is mandatory; negative outlet velocity must raise."""
    from square_flow.field import FlowField

    field = make_field(nx=5, ny=1, u=2.0)
    field.u_face[:, -1] = -1.0
    with pytest.raises(ValueError, match="backflow at the outlet"):
        FlowField.from_arrays(
            u_face=field.u_face,
            v_face=field.v_face,
            fluid=field.fluid,
            x=field.x,
            y=field.y,
            dx=field.dx,
            dy=field.dy,
            H=field.H,
            L=field.L,
            D=field.D,
            rho=field.rho,
            cp=field.cp,
            k=field.k,
            mu=field.mu,
            T_in=field.T_in,
            T_wall=field.T_wall,
            velocity_reference=field.velocity_reference,
            validation="full",
        )


def test_adiabatic_top_and_bottom_walls():
    """Channel top/bottom contribute neither conduction nor convection."""
    field = make_field(nx=5, ny=1, u=2.0)
    adiabatic = [f for f in iter_faces(field) if f.kind == "adiabatic"]
    assert len(adiabatic) == 2 * field.nx  # bottom + top faces of the single row
    for f in adiabatic:
        assert f.diffusion == 0.0
        assert f.boundary_T != f.boundary_T  # NaN: no boundary value used
    # A Dirichlet error at the walls would show as +2*kA/d in every diagonal.
    m = _dense(field)
    d_int = field.k * field.dy / field.dx
    c_adv = field.rho * field.cp * 2.0 * field.dy
    assert m[2, 2] == pytest.approx(2 * d_int + c_adv)


def test_wall_dirichlet_half_grid_distance():
    """Obstacle wall conductance is D = 2 k A / d and raises the rhs by D * T_wall."""
    field = make_field(nx=8, ny=4, u=2.0, solid=(3, 5, 1, 2))
    ls = assemble_system(field)
    m = ls.matrix.toarray()
    d_half = field.k * field.dy / (0.5 * field.dx)
    c_adv = field.rho * field.cp * 2.0 * field.dy
    d_int = field.k * field.dy / field.dx

    # Fluid cell just west of the solid block, row 1: west internal (inflow,
    # so D only), east wall at half-grid distance, north/south internal.
    pw = int(ls.index_map[1, 2])
    assert m[pw, pw] == pytest.approx(3 * d_int + d_half)
    assert ls.rhs[pw] == pytest.approx(d_half * field.T_wall)  # C = 0 at the wall

    walls = [f for f in iter_faces(field) if f.kind == "wall"]
    assert len(walls) == 10  # 2 west + 2 east + 3 bottom + 3 top
    for f in walls:
        expected = (
            field.k * f.area / (0.5 * (field.dx if f.orientation == "x" else field.dy))
        )
        assert f.diffusion == pytest.approx(expected)  # k A / (d/2)
        assert f.boundary_T == pytest.approx(field.T_wall)


def test_solid_cells_get_no_unknowns():
    field = make_field(nx=8, ny=4, u=2.0, solid=(3, 5, 1, 2))
    ls = assemble_system(field)
    assert ls.matrix.shape == (field.fluid_count, field.fluid_count)
    assert field.fluid_count == 8 * 4 - 6
    assert (ls.index_map[~field.fluid] == -1).all()
    assert (np.sort(ls.index_map[field.fluid]) == np.arange(field.fluid_count)).all()


def test_m_matrix_off_diagonals_nonpositive():
    """Sign structure of an M-matrix: every off-diagonal entry is <= 0.

    (Diagonal dominance additionally requires a divergence-free field, where
    every purely-internal row sums to the vanishing net convective outflow;
    that property is checked on the real system in test_case.py.)
    """
    field = make_field(nx=8, ny=4, u=2.0, solid=(3, 5, 1, 2))
    matrix = assemble_system(field).matrix.tocsc()
    off_diagonal = matrix - sp.diags(matrix.diagonal())
    assert (off_diagonal.data <= 0).all()


def test_m_matrix_and_diagonal_dominance_on_divergence_free_field():
    """On a divergence-free field the assembled matrix is an M-matrix: weak
    diagonal dominance everywhere (row sums equal the net convective outflow,
    which vanishes by mass conservation) and strict dominance on Dirichlet
    boundary rows."""
    field = make_field(nx=8, ny=4, u=2.0, validation="full")  # no solid: div-free
    matrix = assemble_system(field).matrix.tocsc()

    row_abs_sum = np.asarray(abs(matrix).sum(axis=1)).ravel()
    diagonal = np.abs(matrix.diagonal())
    # Note ||A||_inf-style row sums include the diagonal itself.
    assert (diagonal >= row_abs_sum - diagonal - 1e-12).all()
    inlet_rows = [f.p for f in iter_faces(field) if f.kind == "inlet"]
    assert (
        diagonal[inlet_rows] > row_abs_sum[inlet_rows] - diagonal[inlet_rows] + 1e-12
    ).all()


def test_two_row_channel_couples_only_through_internal_faces():
    field = make_field(nx=4, ny=2, u=2.0)
    m = _dense(field)
    d_int_x = field.k * field.dy / field.dx
    d_int_y = field.k * field.dx / field.dy
    c_adv = field.rho * field.cp * 2.0 * field.dy
    d_half = field.k * field.dy / (0.5 * field.dx)

    # Cell (0, 0): inlet + east face (outflow: D + C) + north internal diffusion.
    assert m[0, 0] == pytest.approx(d_half + d_int_x + c_adv + d_int_y)
    assert m[0, 1] == pytest.approx(-d_int_x)  # east neighbour is downwind: D only
    assert m[0, 4] == pytest.approx(
        -d_int_y
    )  # north neighbour (row-major index), no wall terms
    assert assemble_system(field).rhs[2] == pytest.approx(0.0)  # interior: no source
