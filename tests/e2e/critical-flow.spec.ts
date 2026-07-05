/*
 * E2E - Flujo crítico (SPECS §8)
 * landing → contexto → 5 escenarios (con consecuencia) → perfil → email → share.
 * Un lead magnet caído capta cero leads: este test es la métrica de
 * disponibilidad del negocio. Sin API keys el backend responde con el
 * fallback determinístico, así que el flujo completo es verificable en CI.
 */

import { test, expect } from '@playwright/test';

test('flujo crítico: landing → escenarios → perfil → email → share', async ({ page }) => {
  await page.goto('/');

  // S0/S1 - Landing + contexto
  await expect(page.getByRole('heading', { name: 'Orientación Vocacional' })).toBeVisible();
  const startButton = page.getByRole('button', { name: 'Empezar' });
  await expect(startButton).toBeEnabled();
  await startButton.click();

  // S2-S6 - Cinco escenarios: elegir opción → ver consecuencia → continuar
  for (let step = 1; step <= 5; step++) {
    await expect(page.getByText(`Paso ${step} de 5`)).toBeVisible();
    await page.getByTestId('choice').first().click();
    await page.getByRole('button', { name: 'Continuar' }).click();
  }

  // S7/S8 - Perfil generado (fallback determinístico sin OPENAI_API_KEY)
  await expect(page.getByText('Carreras recomendadas')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Recibe tu reporte completo' }).click();

  // S9 - Gate de email después del valor
  await expect(page.getByPlaceholder('Tu nombre')).toBeVisible();
  await page.getByPlaceholder('Tu nombre').fill('Test User');
  await page.getByPlaceholder('tu@email.com').fill('e2e-test@example.com');
  await expect(page.getByRole('checkbox')).toBeVisible();
  await page.getByRole('checkbox').check();
  await expect(page.getByRole('button', { name: 'Enviar reporte' })).toBeEnabled();
  await page.getByRole('button', { name: 'Enviar reporte' }).click();

  // S10 - Share card
  await expect(page.getByText('Mi perfil de ingeniería')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Compartir' })).toBeVisible();
});

test('el gate de email exige consentimiento explícito', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();

  for (let step = 1; step <= 5; step++) {
    await page.getByTestId('choice').first().click();
    await page.getByRole('button', { name: 'Continuar' }).click();
  }

  await expect(page.getByText('Carreras recomendadas')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Recibe tu reporte completo' }).click();

  await expect(page.getByPlaceholder('Tu nombre')).toBeVisible();
  await page.getByPlaceholder('Tu nombre').fill('Test User');
  await page.getByPlaceholder('tu@email.com').fill('e2e-test@example.com');
  // Sin marcar el checkbox: el botón debe seguir deshabilitado
  await expect(page.getByRole('button', { name: 'Enviar reporte' })).toBeDisabled();
});
