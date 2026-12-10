import { describe, expect, it } from 'vitest';
import { conSslVerificado } from '../src/db.js';

const neon = 'postgresql://u:p@ep-x.neon.tech/db';

describe('conexión a PostgreSQL', () => {
  it('pide verificar el certificado cuando la dirección dice require, prefer o verify-ca', () => {
    expect(conSslVerificado(`${neon}?sslmode=require`)).toBe(`${neon}?sslmode=verify-full`);
    expect(conSslVerificado(`${neon}?sslmode=require&channel_binding=require`)).toBe(
      `${neon}?sslmode=verify-full&channel_binding=require`,
    );
    expect(conSslVerificado(`${neon}?channel_binding=require&sslmode=prefer`)).toBe(
      `${neon}?channel_binding=require&sslmode=verify-full`,
    );
    expect(conSslVerificado(`${neon}?sslmode=verify-ca`)).toBe(`${neon}?sslmode=verify-full`);
  });

  it('no toca las direcciones locales ni las que ya dicen otra cosa', () => {
    expect(conSslVerificado('postgres://visag:x@localhost:5432/postgres')).toBe(
      'postgres://visag:x@localhost:5432/postgres',
    );
    expect(conSslVerificado(`${neon}?sslmode=verify-full`)).toBe(`${neon}?sslmode=verify-full`);
    expect(conSslVerificado(`${neon}?sslmode=disable`)).toBe(`${neon}?sslmode=disable`);
  });
});
