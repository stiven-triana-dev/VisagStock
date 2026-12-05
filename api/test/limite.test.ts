import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../src/app.js';
import type { Pool } from '../src/db.js';
import { configPrueba } from './ayuda.js';

const sinBase = {} as Pool;
let servidorCloudflare = 0;

function intento(app: ReturnType<typeof crearApp>, ipReal: string) {
  servidorCloudflare += 1;
  return request(app)
    .post('/api/sesion')
    .set('X-Forwarded-For', `172.68.0.${servidorCloudflare % 250}`)
    .set('CF-Connecting-IP', ipReal)
    .send({ usuario: 'admin', clave: `clave-mala-${servidorCloudflare}` });
}

describe('límite de intentos de inicio de sesión', () => {
  it('detrás de Cloudflare cuenta por la IP real aunque cambie el servidor de Cloudflare', async () => {
    const app = crearApp(sinBase, { ...configPrueba, ENCABEZADO_IP_CLIENTE: 'CF-Connecting-IP' });

    for (let numero = 1; numero <= 10; numero += 1) {
      expect((await intento(app, '198.51.100.20')).status).toBe(401);
    }

    const bloqueado = await intento(app, '198.51.100.20');
    expect(bloqueado.status).toBe(429);
    expect(Number(bloqueado.headers['retry-after'])).toBeGreaterThan(0);
    expect((await intento(app, '198.51.100.21')).status).toBe(401);
  });

  it('sin el encabezado configurado ignora CF-Connecting-IP y cuenta por la conexión', async () => {
    const app = crearApp(sinBase, configPrueba);
    const desdeLaMismaConexion = (ipInventada: string) =>
      request(app)
        .post('/api/sesion')
        .set('X-Forwarded-For', '203.0.113.7')
        .set('CF-Connecting-IP', ipInventada)
        .send({ usuario: 'admin', clave: 'clave-mala' });

    for (let numero = 1; numero <= 10; numero += 1) {
      expect((await desdeLaMismaConexion(`198.51.100.${numero}`)).status).toBe(401);
    }

    expect((await desdeLaMismaConexion('198.51.100.99')).status).toBe(429);
  });
});
