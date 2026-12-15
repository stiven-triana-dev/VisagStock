import { vi } from 'vitest';

export interface Llamada {
  ruta: string;
  metodo: string;
  cuerpo: unknown;
}

type Respuesta = { estado?: number; cuerpo?: unknown; sinJson?: boolean } | Error | DOMException;
type Manejador = Respuesta | ((llamada: Llamada) => Respuesta);

export function apiFalsa(rutas: Record<string, Manejador>) {
  const llamadas: Llamada[] = [];
  const fetchFalso = vi.fn(async (url: string, opciones: RequestInit = {}) => {
    const ruta = url.replace(/^\/api/, '');
    const metodo = opciones.method ?? 'GET';
    const llamada = { ruta, metodo, cuerpo: opciones.body ? JSON.parse(String(opciones.body)) : undefined };
    llamadas.push(llamada);
    const base = ruta.split('?')[0] ?? ruta;
    const clave = [`${metodo} ${ruta}`, `${metodo} ${base}`, ruta, base].find((k) => k in rutas);
    const manejador: Manejador = (clave === undefined ? undefined : rutas[clave]) ?? { estado: 404, cuerpo: { error: 'No existe' } };
    const respuesta = typeof manejador === 'function' ? manejador(llamada) : manejador;
    if (respuesta instanceof Error || respuesta instanceof DOMException) throw respuesta;
    const estado = respuesta.estado ?? 200;
    if (estado === 204) return new Response(null, { status: 204 });
    const cuerpo = respuesta.sinJson ? '<html>caído</html>' : JSON.stringify(respuesta.cuerpo ?? null);
    return new Response(cuerpo, { status: estado, headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchFalso);
  return { llamadas, fetchFalso };
}
