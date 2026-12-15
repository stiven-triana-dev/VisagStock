import { createBrowserRouter, Link, RouterProvider } from 'react-router';
import { Cargando } from './componentes/comunes';
import { Marco } from './componentes/Marco';
import { Entrar } from './paginas/Entrar';
import { Movimientos } from './paginas/Movimientos';
import { Producto } from './paginas/Producto';
import { Productos } from './paginas/Productos';
import { Resumen } from './paginas/Resumen';
import { useSesion } from './sesion';

export function NoEncontrada() {
  return (
    <>
      <h1>Esta página no existe</h1>
      <Link className="enlace-flecha" to="/">
        Ir al resumen ↗
      </Link>
    </>
  );
}

export const RUTAS = [
  {
    element: <Marco />,
    children: [
      { index: true, element: <Resumen /> },
      { path: 'productos', element: <Productos /> },
      { path: 'productos/:id', element: <Producto /> },
      { path: 'movimientos', element: <Movimientos /> },
      { path: '*', element: <NoEncontrada /> },
    ],
  },
];

const enrutador = createBrowserRouter(RUTAS);

export function Aplicacion() {
  const { usuario, comprobando } = useSesion();
  if (comprobando) return <Cargando texto="Abriendo VisagStock…" />;
  if (!usuario) return <Entrar />;
  return <RouterProvider router={enrutador} />;
}
