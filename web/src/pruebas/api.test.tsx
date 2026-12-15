import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi, pedir, SESION_VENCIDA, useDatos } from '../api';
import { apiFalsa } from './apiFalsa';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pedir', () => {
  it('devuelve el JSON de una respuesta correcta', async () => {
    apiFalsa({ '/estado': { cuerpo: { estado: 'ok' } } });
    await expect(pedir('/estado')).resolves.toEqual({ estado: 'ok' });
  });

  it('manda el cuerpo como JSON con su encabezado', async () => {
    const { fetchFalso, llamadas } = apiFalsa({ 'POST /minimos': { cuerpo: { simulado: false } } });
    await pedir('/minimos', { metodo: 'POST', cuerpo: { minimo: 3 } });
    expect(llamadas[0]).toEqual({ ruta: '/minimos', metodo: 'POST', cuerpo: { minimo: 3 } });
    expect(fetchFalso.mock.calls[0]?.[1]?.headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it('un 204 no trae cuerpo', async () => {
    apiFalsa({ 'DELETE /sesion': { estado: 204 } });
    await expect(pedir('/sesion', { metodo: 'DELETE' })).resolves.toBeUndefined();
  });

  it('convierte el error de la API con su estado y los campos inválidos', async () => {
    apiFalsa({ '/movimientos': { estado: 400, cuerpo: { error: 'Datos inválidos', campos: [{ campo: 'unidades', mensaje: 'Debe ser mayor que 0' }] } } });
    const error = await pedir('/movimientos').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorApi);
    expect(error).toMatchObject({ estado: 400, message: 'Datos inválidos', campos: [{ campo: 'unidades' }] });
  });

  it('si el error no es JSON usa un mensaje genérico', async () => {
    apiFalsa({ '/resumen': { estado: 502, sinJson: true } });
    await expect(pedir('/resumen')).rejects.toMatchObject({ estado: 502, message: 'Ocurrió un error inesperado' });
  });

  it('un 401 avisa que la sesión venció, salvo al iniciar sesión', async () => {
    const alVencer = vi.fn();
    window.addEventListener(SESION_VENCIDA, alVencer);
    apiFalsa({ '/resumen': { estado: 401, cuerpo: { error: 'Inicia sesión' } }, 'POST /sesion': { estado: 401, cuerpo: { error: 'Clave incorrecta' } } });

    await pedir('/resumen').catch(() => undefined);
    await pedir('/sesion', { metodo: 'POST', cuerpo: {} }).catch(() => undefined);

    expect(alVencer).toHaveBeenCalledTimes(1);
    window.removeEventListener(SESION_VENCIDA, alVencer);
  });

  it('sin conexión explica qué pasó', async () => {
    apiFalsa({ '/resumen': new TypeError('Failed to fetch') });
    await expect(pedir('/resumen')).rejects.toMatchObject({ estado: 0, message: expect.stringContaining('No hay conexión') });
  });

  it('una petición cancelada no se disfraza de error de conexión', async () => {
    apiFalsa({ '/resumen': new DOMException('cancelada', 'AbortError') });
    await expect(pedir('/resumen')).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('useDatos', () => {
  it('carga los datos y los puede recargar', async () => {
    let veces = 0;
    apiFalsa({ '/resumen': () => ({ cuerpo: { vez: ++veces } }) });
    const { result } = renderHook(() => useDatos<{ vez: number }>('/resumen'));

    expect(result.current.cargando).toBe(true);
    await waitFor(() => expect(result.current.datos).toEqual({ vez: 1 }));
    act(() => result.current.recargar());
    await waitFor(() => expect(result.current.datos).toEqual({ vez: 2 }));
    expect(result.current.cargando).toBe(false);
  });

  it('muestra el mensaje de error', async () => {
    apiFalsa({ '/resumen': { estado: 500, cuerpo: { error: 'Se cayó la base' } } });
    const { result } = renderHook(() => useDatos('/resumen'));
    await waitFor(() => expect(result.current.error).toBe('Se cayó la base'));
    expect(result.current.cargando).toBe(false);
  });

  it('sin ruta no pide nada', () => {
    const { fetchFalso } = apiFalsa({});
    const { result } = renderHook(() => useDatos(null));
    expect(result.current.cargando).toBe(false);
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});
