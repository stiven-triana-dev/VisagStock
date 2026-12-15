import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Entrar } from '../paginas/Entrar';
import { ContextoSesion, type ValorSesion } from '../sesion';
import { ErrorApi } from '../api';
import { apiFalsa } from './apiFalsa';

afterEach(() => {
  vi.unstubAllGlobals();
});

function montar(cambios: Partial<ValorSesion> = {}) {
  const sesion: ValorSesion = {
    usuario: null,
    invitado: false,
    comprobando: false,
    entrar: vi.fn(async () => undefined),
    entrarComoInvitado: vi.fn(async () => undefined),
    salir: vi.fn(async () => undefined),
    ...cambios,
  };
  render(
    <ContextoSesion.Provider value={sesion}>
      <Entrar />
    </ContextoSesion.Provider>,
  );
  return sesion;
}

describe('pantalla de entrada', () => {
  it('no deja enviar hasta tener usuario y contraseña, y quita los espacios del usuario', async () => {
    apiFalsa({ '/invitado': { cuerpo: { activo: false } } });
    const sesion = montar();
    const boton = screen.getByRole('button', { name: 'Entrar ↗' });

    expect(boton).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Usuario'), '  admin  ');
    expect(boton).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Contraseña'), 'clave-secreta');
    await userEvent.click(boton);

    expect(sesion.entrar).toHaveBeenCalledWith('admin', 'clave-secreta');
  });

  it('muestra el error de la API y deja volver a intentar', async () => {
    apiFalsa({ '/invitado': { cuerpo: { activo: false } } });
    montar({ entrar: vi.fn(async () => Promise.reject(new ErrorApi(401, 'Usuario o contraseña incorrectos'))) });

    await userEvent.type(screen.getByLabelText('Usuario'), 'admin');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'mala');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar ↗' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos');
    expect(screen.getByRole('button', { name: 'Entrar ↗' })).toBeEnabled();
  });

  it('un error raro tiene un mensaje claro', async () => {
    apiFalsa({ '/invitado': { cuerpo: { activo: false } } });
    montar({ entrar: vi.fn(async () => Promise.reject('algo raro')) });

    await userEvent.type(screen.getByLabelText('Usuario'), 'admin');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'clave');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar ↗' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo iniciar sesión');
  });

  it('el botón de invitado solo aparece si la demo está activa', async () => {
    apiFalsa({ '/invitado': { cuerpo: { activo: true } } });
    const sesion = montar();

    await userEvent.click(await screen.findByRole('button', { name: 'Entrar como invitado ↗' }));

    expect(sesion.entrarComoInvitado).toHaveBeenCalled();
  });

  it('sin demo activa no hay botón de invitado', async () => {
    const { llamadas } = apiFalsa({ '/invitado': { cuerpo: { activo: false } } });
    montar();
    await vi.waitFor(() => expect(llamadas).toHaveLength(1));
    expect(screen.queryByRole('button', { name: /invitado/ })).not.toBeInTheDocument();
  });
});
