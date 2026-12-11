'use client';

import { useEffect } from 'react';

// Servido desde nuestro dominio (scripts/copy-swagger.mjs), no desde un CDN externo.
const CDN = '/swagger-ui';

declare global {
  interface Window { SwaggerUIBundle?: (opts: Record<string, unknown>) => void }
}

export default function DocsPage() {
  useEffect(() => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = `${CDN}/swagger-ui.css`;
    document.head.appendChild(css);
    const script = document.createElement('script');
    script.src = `${CDN}/swagger-ui-bundle.js`;
    script.onload = () => window.SwaggerUIBundle?.({ url: '/openapi.json', dom_id: '#swagger', deepLinking: true });
    document.body.appendChild(script);
    return () => {
      css.remove();
      script.remove();
    };
  }, []);

  return (
    <div>
      <h1>Documentación de la API</h1>
      <p>
        Especificación OpenAPI en <a href="/openapi.json" data-testid="openapi-link">/openapi.json</a> (impórtala en Postman, Insomnia o
        tu framework de pruebas). Para endpoints protegidos usa <code>Authorization: Bearer &lt;token&gt;</code> con el token de login.
      </p>
      <div id="swagger" data-testid="swagger-ui" />
    </div>
  );
}
