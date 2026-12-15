import type { Movimiento, ProductoStock } from '../tipos';

export function producto(datos: Partial<ProductoStock> = {}): ProductoStock {
  return {
    id: 'p010',
    nombre: 'Camiseta Oversize',
    categoria: 'Camisetas',
    imagen: '/img/p010.jpg',
    precio: 59000,
    total: 7,
    estado: 'bajo',
    tallas: [
      { tallaId: 1, talla: 'S', cantidad: 2, minimo: 2, estado: 'bajo' },
      { tallaId: 2, talla: 'M', cantidad: 5, minimo: 2, estado: 'disponible' },
    ],
    ...datos,
  };
}

export function movimiento(datos: Partial<Movimiento> = {}): Movimiento {
  return {
    id: 1,
    productoId: 'p010',
    producto: 'Camiseta Oversize',
    tallaId: 2,
    talla: 'M',
    tipo: 'ingreso',
    condicion: null,
    unidades: 3,
    cantidad: 3,
    stockResultante: 5,
    motivo: 'Compra a proveedor',
    usuario: 'admin',
    fecha: '2026-12-10T15:00:00Z',
    ...datos,
  };
}
