import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Movimientos } from '../paginas/Movimientos';
import { Producto } from '../paginas/Producto';
import { Productos } from '../paginas/Productos';
import { Resumen } from '../paginas/Resumen';
import { ContextoSesion, type ValorSesion } from '../sesion';
import { apiFalsa } from './apiFalsa';
import { movimiento, producto } from './datos';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion: ValorSesion = {
  usuario: 'admin',
  invitado: false,
  comprobando: false,
  entrar: vi.fn(),
  entrarComoInvitado: vi.fn(),
  salir: vi.fn(),
};

function abrir(ruta: string) {
  render(
    <ContextoSesion.Provider value={sesion}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/" element={<Resumen />} />
          <Route path="/productos" element={<Productos />} />
          <Route path="/productos/:id" element={<Producto />} />
          <Route path="/movimientos" element={<Movimientos />} />
        </Routes>
      </MemoryRouter>
    </ContextoSesion.Provider>,
  );
}

function resumen(cambios: Record<string, unknown> = {}) {
  return {
    productos: 108,
    unidades: 1250,
    agotados: 3,
    bajos: 5,
    ultimos7Dias: { movimientos: 12, ingresos: 40, despachos: 1, devoluciones: 0, danadas: 2 },
    alertas: [producto({ tallas: [
      { tallaId: 1, talla: 'S', cantidad: 1, minimo: 2, estado: 'bajo' },
      { tallaId: 2, talla: 'M', cantidad: 0, minimo: 2, estado: 'agotado' },
      { tallaId: 3, talla: 'L', cantidad: 9, minimo: 2, estado: 'disponible' },
    ] })],
    recientes: [movimiento()],
    ...cambios,
  };
}

describe('resumen', () => {
  it('muestra las cifras, la semana en singular y plural, y las tallas por reponer', async () => {
    apiFalsa({ '/resumen': { cuerpo: resumen() } });
    abrir('/');

    expect(await screen.findByText('1.250')).toBeInTheDocument();
    const semana = screen.getByRole('region', { name: 'Últimos 7 días' });
    expect(semana).toHaveTextContent('1 unidad despachada');
    expect(semana).toHaveTextContent('40 unidades ingresadas');
    expect(screen.getByText('S: 1 · M: 0')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Con stock bajo/ })).toHaveAttribute('href', '/productos?estado=bajo');
  });

  it('sin unidades invita a registrar el primer ingreso', async () => {
    apiFalsa({ '/resumen': { cuerpo: resumen({ unidades: 0, alertas: [], recientes: [] }) } });
    abrir('/');

    expect(await screen.findByText(/Aún no hay unidades registradas/)).toBeInTheDocument();
    expect(screen.getByText(/Todavía no hay movimientos/)).toBeInTheDocument();
  });

  it('con unidades y sin alertas dice que todo está en orden', async () => {
    apiFalsa({ '/resumen': { cuerpo: resumen({ alertas: [] }) } });
    abrir('/');
    expect(await screen.findByText(/Todo en orden/)).toBeInTheDocument();
  });

  it('si la API falla lo dice', async () => {
    apiFalsa({ '/resumen': { estado: 500, cuerpo: { error: 'No se pudo leer el inventario' } } });
    abrir('/');
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo leer el inventario');
  });
});

describe('productos', () => {
  it('lista los productos con su estado y sus tallas', async () => {
    apiFalsa({ '/productos': { cuerpo: { total: 1, pagina: 1, porPagina: 24, productos: [producto()] } } });
    abrir('/productos');

    expect(await screen.findByText('1 producto')).toBeInTheDocument();
    const tarjeta = screen.getByRole('link', { name: /Camiseta Oversize/ });
    expect(tarjeta).toHaveAttribute('href', '/productos/p010');
    expect(within(tarjeta).getByText('Stock bajo')).toBeInTheDocument();
    expect(within(tarjeta).getByLabelText('Unidades por talla')).toHaveTextContent('S2M5');
  });

  it('filtra por estado y busca sin pedir en cada tecla', async () => {
    const { llamadas } = apiFalsa({ '/productos': { cuerpo: { total: 0, pagina: 1, porPagina: 24, productos: [] } } });
    abrir('/productos');
    expect(await screen.findByText('No encontramos productos con esos filtros.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Agotados' }));
    await waitFor(() => expect(llamadas.at(-1)?.ruta).toContain('estado=agotado'));
    expect(screen.getByRole('button', { name: 'Agotados' })).toHaveAttribute('aria-pressed', 'true');

    const antes = llamadas.length;
    await userEvent.type(screen.getByPlaceholderText('Buscar por nombre o categoría'), 'gorra');
    await waitFor(() => expect(llamadas.at(-1)?.ruta).toContain('buscar=gorra'));
    expect(llamadas.length - antes).toBe(1);
  });

  it('pasa de página', async () => {
    const { llamadas } = apiFalsa({
      '/productos': ({ ruta }) => ({
        cuerpo: { total: 50, pagina: ruta.includes('pagina=2') ? 2 : 1, porPagina: 24, productos: [producto()] },
      }),
    });
    abrir('/productos');

    await userEvent.click(await screen.findByRole('button', { name: 'Siguiente →' }));

    await waitFor(() => expect(llamadas.at(-1)?.ruta).toContain('pagina=2'));
    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
    expect(screen.getByText('50 productos')).toBeInTheDocument();
  });

  it('si la API falla lo dice', async () => {
    apiFalsa({ '/productos': { estado: 503, cuerpo: { error: 'Servidor ocupado' } } });
    abrir('/productos');
    expect(await screen.findByRole('alert')).toHaveTextContent('Servidor ocupado');
  });
});

describe('detalle de un producto', () => {
  it('muestra el stock por talla, el mínimo editable y el historial', async () => {
    apiFalsa({ '/productos/p010': { cuerpo: { producto: producto({ estado: 'agotado' }), movimientos: [movimiento()] } } });
    abrir('/productos/p010');

    expect(await screen.findByRole('heading', { name: 'Camiseta Oversize' })).toBeInTheDocument();
    expect(screen.getByLabelText('Mínimo para la talla S')).toHaveValue(2);
    expect(screen.getByText('Compra a proveedor')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver historial completo ↗' })).toHaveAttribute('href', '/movimientos?productoId=p010');
  });

  it('sin movimientos lo dice', async () => {
    apiFalsa({ '/productos/p010': { cuerpo: { producto: producto(), movimientos: [] } } });
    abrir('/productos/p010');
    expect(await screen.findByText('Este producto todavía no tiene movimientos.')).toBeInTheDocument();
  });

  it('un producto que no existe muestra el error y deja volver', async () => {
    apiFalsa({ '/productos/p999': { estado: 404, cuerpo: { error: 'Producto no encontrado' } } });
    abrir('/productos/p999');
    expect(await screen.findByRole('alert')).toHaveTextContent('Producto no encontrado');
    expect(screen.getByRole('link', { name: '← Volver a productos' })).toHaveAttribute('href', '/productos');
  });
});

describe('historial de movimientos', () => {
  it('filtra por tipo y fechas, y los puede quitar', async () => {
    const { llamadas } = apiFalsa({ '/movimientos': { cuerpo: { total: 1, pagina: 1, porPagina: 30, movimientos: [movimiento()] } } });
    abrir('/movimientos');
    expect(await screen.findByText('1 movimiento')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Quitar filtros' })).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'despacho');
    await waitFor(() => expect(llamadas.at(-1)?.ruta).toContain('tipo=despacho'));
    await userEvent.type(screen.getByLabelText('Desde'), '2026-12-01');
    await waitFor(() => expect(llamadas.at(-1)?.ruta).toContain('desde=2026-12-01'));

    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    await waitFor(() => expect(llamadas.at(-1)?.ruta).toBe('/movimientos?pagina=1&porPagina=30'));
  });

  it('con el filtro de un producto lo nombra y explica si no hay resultados', async () => {
    apiFalsa({ '/movimientos': { cuerpo: { total: 0, pagina: 1, porPagina: 30, movimientos: [] } } });
    abrir('/movimientos?productoId=p010');
    expect(await screen.findByText('No hay movimientos con esos filtros.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'p010' })).toHaveAttribute('href', '/productos/p010');
  });

  it('sin filtros y sin datos dice que todavía no hay', async () => {
    apiFalsa({ '/movimientos': { cuerpo: { total: 0, pagina: 1, porPagina: 30, movimientos: [] } } });
    abrir('/movimientos');
    expect(await screen.findByText('Todavía no hay movimientos.')).toBeInTheDocument();
  });

  it('si la API falla lo dice', async () => {
    apiFalsa({ '/movimientos': { estado: 500, cuerpo: { error: 'Error al leer el kárdex' } } });
    abrir('/movimientos');
    expect(await screen.findByRole('alert')).toHaveTextContent('Error al leer el kárdex');
  });
});
