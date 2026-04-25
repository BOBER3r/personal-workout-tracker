import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from './Login';
import { AuthContext } from '../auth/AuthContext';

const ctxValue = {
  user: null,
  loading: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  refresh: vi.fn(),
};

describe('<Login />', () => {
  it('renders email + password inputs and submit button', () => {
    render(
      <MemoryRouter>
        <AuthContext.Provider value={ctxValue}>
          <Login />
        </AuthContext.Provider>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('login-email')).toBeInTheDocument();
    expect(screen.getByTestId('login-password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });
});
