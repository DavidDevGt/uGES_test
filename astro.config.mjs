import { defineConfig, envField } from 'astro/config';
import react from '@astrojs/react';
import netlify from '@astrojs/netlify';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  integrations: [react()],
  output: 'server',
  adapter: netlify(),
  vite: {
    plugins: [tailwindcss()]
  },
  /* Variables de entorno tipadas y validadas en build (astro:env).
   * Todas opcionales: sin claves, la app corre en modo fallback/no-op. */
  env: {
    schema: {
      OPENAI_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      OLLAMA_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      OLLAMA_MODEL: envField.string({ context: 'server', access: 'public', optional: true }),
      OLLAMA_BASE_URL: envField.string({ context: 'server', access: 'public', optional: true }),
      GROQ_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      GROQ_MODEL: envField.string({ context: 'server', access: 'public', optional: true }),
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      EMAIL_FROM: envField.string({ context: 'server', access: 'public', optional: true }),
      PUBLIC_POSTHOG_KEY: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_POSTHOG_HOST: envField.string({ context: 'client', access: 'public', optional: true })
    }
  }
});
