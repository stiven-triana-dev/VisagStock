import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Aplicacion, RUTAS } from '../aplicacion';
import { ContextoSesion, ProveedorSesion, type ValorSesion } from '../sesion';
import { apiFalsa } from './apiFalsa';

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

function sesion(cambios: Partial<ValorSesion> = {}): ValorSesion {
  return { usuario: 'admin', invitado: false, comprobando: false, entrar: vi.fn(), entrarComoInvitado: vi.fn(), salir: vi.fn(async () => undefined), ...cambios };
}

function conMarco(ruta: string, valor: ValorSesion) {
  render(
    <ContextoSesion.Provider value={valor}>
      <RouterProvider router={createMemoryRouter(RUTAS, { initialEntries: [ruta] })} />
    </ContextoSesion.Provider>,
  );
}

const RESUMEN_VACIO = { productos: 0, unidades: 0, agotados: 0, bajos: 0, ultimos7Dias: { movimientos: 0, ingresos: 0, despachos: 0, devoluciones: 0, danadas: 0 }, alertas: [], recientes: [] };

describe('aplicación', () => {
  it('mientras comprueba la sesión muestra que está abriendo', () => {
    apiFalsa({ '/sesion': { estado: 401 } });
    render(
      <ContextoSesion.Provider value={sesion({ usuario: null, comprobando: true })}>
        <Aplicacion />
      </ContextoSesion.Provider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Abriendo VisagStock…');
  });

  it('sin sesión muestra la pantalla de entrada', async () => {
    apiFalsa({ 'GET /sesion': { estado: 401 }, '/invitado': { cuerpo: { activo: false } } });
    render(
      <ProveedorSesion>
        <Aplicacion />
      </ProveedorSesion>,
    );
    expect(await screen.findByRole('heading', { name: 'VisagStock' })).toBeInTheDocument();
  });

  it('con sesión abre el resumen dentro del menú', async () => {
    apiFalsa({ 'GET /sesion': { cuerpo: { usuario: 'admin', invitado: false } }, '/resumen': { cuerpo: RESUMEN_VACIO } });
    render(
      <ProveedorSesion>
        <Aplicacion />
      </ProveedorSesion>,
    );
    expect(await screen.findByRole('navigation', { name: 'Principal' })).toBeInTheDocument();
    expect(await screen.findByText(/Aún no hay unidades registradas/)).toBeInTheDocument();
  });

  it('el invitado ve el aviso de que no se guarda y puede salir', async () => {
    apiFalsa({ '/resumen': { cuerpo: RESUMEN_VACIO } });
    const valor = sesion({ usuario: 'invitado', invitado: true });
    conMarco('/', valor);

    expect(screen.getByText('Modo invitado.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(valor.salir).toHaveBeenCalled();
  });

  it('una dirección que no existe ofrece volver al resumen', () => {
    apiFalsa({});
    conMarco('/no-existe', sesion());
    expect(screen.getByRole('heading', { name: 'Esta página no existe' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir al resumen ↗' })).toHaveAttribute('href', '/');
  });
});
