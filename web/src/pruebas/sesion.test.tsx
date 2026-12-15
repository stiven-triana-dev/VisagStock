import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SESION_VENCIDA } from '../api';
import { ProveedorSesion, useSesion } from '../sesion';
import { apiFalsa } from './apiFalsa';

afterEach(() => {
  vi.unstubAllGlobals();
});

function Estado() {
  const { usuario, invitado, comprobando, entrar, entrarComoInvitado, salir } = useSesion();
  return (
    <>
      <p>{comprobando ? 'comprobando' : `usuario: ${usuario ?? 'nadie'}${invitado ? ' (invitado)' : ''}`}</p>
      <button onClick={() => void entrar('admin', 'clave')}>entrar</button>
      <button onClick={() => void entrarComoInvitado()}>invitado</button>
      <button onClick={() => void salir()}>salir</button>
    </>
  );
}

function montar() {
  render(
    <ProveedorSesion>
      <Estado />
    </ProveedorSesion>,
  );
}

describe('sesión', () => {
  it('recuerda la sesión que ya existía', async () => {
    apiFalsa({ 'GET /sesion': { cuerpo: { usuario: 'admin', invitado: false } } });
    montar();
    expect(screen.getByText('comprobando')).toBeInTheDocument();
    expect(await screen.findByText('usuario: admin')).toBeInTheDocument();
  });

  it('sin sesión queda sin usuario', async () => {
    apiFalsa({ 'GET /sesion': { estado: 401, cuerpo: { error: 'Inicia sesión' } } });
    montar();
    expect(await screen.findByText('usuario: nadie')).toBeInTheDocument();
  });

  it('entra, entra como invitado y sale aunque el servidor falle al salir', async () => {
    const { llamadas } = apiFalsa({
      'GET /sesion': { estado: 401 },
      'POST /sesion': { cuerpo: { usuario: 'admin', invitado: false } },
      'POST /sesion/invitado': { cuerpo: { usuario: 'invitado', invitado: true } },
      'DELETE /sesion': { estado: 500 },
    });
    montar();
    await screen.findByText('usuario: nadie');

    await userEvent.click(screen.getByText('entrar'));
    expect(await screen.findByText('usuario: admin')).toBeInTheDocument();
    expect(llamadas.find((l) => l.metodo === 'POST' && l.ruta === '/sesion')?.cuerpo).toEqual({ usuario: 'admin', clave: 'clave' });

    await userEvent.click(screen.getByText('invitado'));
    expect(await screen.findByText('usuario: invitado (invitado)')).toBeInTheDocument();

    await userEvent.click(screen.getByText('salir'));
    expect(await screen.findByText('usuario: nadie')).toBeInTheDocument();
  });

  it('si la sesión vence en otra pantalla, se cierra aquí también', async () => {
    apiFalsa({ 'GET /sesion': { cuerpo: { usuario: 'admin', invitado: false } } });
    montar();
    await screen.findByText('usuario: admin');

    act(() => {
      window.dispatchEvent(new Event(SESION_VENCIDA));
    });

    await waitFor(() => expect(screen.getByText('usuario: nadie')).toBeInTheDocument());
  });

  it('usarla fuera del proveedor es un error de programación', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useSesion())).toThrow('useSesion debe usarse dentro de ProveedorSesion');
  });
});
