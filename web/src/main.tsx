import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Aplicacion } from './aplicacion';
import { ProveedorSesion } from './sesion';
import './estilos.css';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento raiz');

createRoot(raiz).render(
  <StrictMode>
    <ProveedorSesion>
      <Aplicacion />
    </ProveedorSesion>
  </StrictMode>,
);
