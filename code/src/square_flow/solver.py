"""Linear solve and the dimensionless residual measure for the algebraic system."""

from __future__ import annotations

import numpy as np
import scipy.sparse as sp
from scipy.sparse.linalg import spsolve

__all__ = ["solve_system", "matrix_residual"]


def solve_system(matrix: sp.csr_array, rhs: np.ndarray) -> np.ndarray:
    """Direct sparse solve of ``A T = b`` (the system is small, n ~ 1e4)."""
    return np.asarray(spsolve(matrix.tocsc(), rhs), dtype=float)


def matrix_residual(matrix: sp.csr_array, rhs: np.ndarray, x: np.ndarray) -> float:
    """Dimensionless infinity-norm residual of an approximate solution.

    Definition::

        r = max_i |(A x - b)_i| / ( ||A||_inf * ||x||_inf + ||b||_inf )

    with ``||A||_inf`` the maximum absolute row sum.  The value is 0 for an
    exact solve and O(1) for a solution at the wrong scale; it is scale
    invariant, so it can be compared with the tolerance independently of the
    physical units of ``A``, ``x`` and ``b``.
    """
    residual = matrix @ x - rhs
    numerator = float(np.abs(residual).max())
    norm_a = float(abs(matrix).sum(axis=1).max())
    denominator = norm_a * float(np.abs(x).max()) + float(np.abs(rhs).max())
    return numerator / denominator if denominator > 0.0 else numerator
