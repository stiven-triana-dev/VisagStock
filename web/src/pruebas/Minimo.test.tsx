import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Minimo } from '../componentes/Minimo';
import type { TallaStock } from '../tipos';
import { apiFalsa } from './apiFalsa';

afterEach(() => {
  vi.unstubAllGlobals();
});

const talla: TallaStock = { tallaId: 2, talla: 'M', cantidad: 5, minimo: 2, estado: 'disponible' };

function montar(alGuardar = vi.fn()) {
  render(<Minimo productoId="p010" talla={talla} alGuardar={alGuardar} />);
  return { campo: screen.getByLabelText('Mínimo para la talla M'), alGuardar };
}

describe('mínimo por talla', () => {
  it('solo ofrece guardar cuando el valor cambia y es un entero de 0 en adelante', async () => {
    const { campo } = montar();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();

    for (const invalido of ['-1', '2.5', '']) {
      await userEvent.clear(campo);
      if (invalido) await userEvent.type(campo, invalido);
      expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
    }

    await userEvent.clear(campo);
    await userEvent.type(campo, '0');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument();
  });

  it('guarda el nuevo mínimo y avisa para recargar', async () => {
    const { llamadas } = apiFalsa({ 'PUT /minimos': { cuerpo: { simulado: false } } });
    const { campo, alGuardar } = montar();

    await userEvent.clear(campo);
    await userEvent.type(campo, '4');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await vi.waitFor(() => expect(alGuardar).toHaveBeenCalled());
    expect(llamadas[0]?.cuerpo).toEqual({ productoId: 'p010', tallaId: 2, minimo: 4 });
  });

  it('con el invitado dice que la prueba salió bien pero no guarda', async () => {
    apiFalsa({ 'PUT /minimos': { cuerpo: { simulado: true } } });
    const { campo, alGuardar } = montar();

    await userEvent.clear(campo);
    await userEvent.type(campo, '4');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Prueba correcta: no se guarda');
    expect(alGuardar).not.toHaveBeenCalled();
  });

  it('si falla lo dice y al corregir el valor quita el error', async () => {
    apiFalsa({ 'PUT /minimos': { estado: 500, cuerpo: { error: 'falló' } } });
    const { campo } = montar();

    await userEvent.clear(campo);
    await userEvent.type(campo, '4');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No se guardó');
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    await userEvent.type(campo, '5');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
