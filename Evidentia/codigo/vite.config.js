import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Solo en la versión compilada: el navegador bloquea cualquier conexión de red de la página.
const csp = {
  name: "csp-sin-red",
  apply: "build",
  transformIndexHtml: () => [{
    tag: "meta",
    attrs: {
      "http-equiv": "Content-Security-Policy",
      content: "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'",
    },
    injectTo: "head-prepend",
  }],
};

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), csp],
});
