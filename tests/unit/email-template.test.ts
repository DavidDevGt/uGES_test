/*
 * Unit Tests - EmailTemplateRenderer
 * Cubre el escape anti-XSS, la divulgación legal (tracking + menores) y las
 * secciones condicionales del reporte.
 */

import { describe, it, expect } from 'vitest';
import { EmailTemplateRenderer, type CareerPresentation, type RecommendationContext } from '../../src/lib/email-template';
import type { ProfileResponse } from '../../src/domain/types';

const renderer = new EmailTemplateRenderer();

const primary: CareerPresentation = {
  name: 'Ingeniería en Sistemas',
  url: 'https://galileo.edu/sistemas',
  faculty: 'FISICC',
  modalities: ['presencial', 'virtual']
};

const alt: CareerPresentation = {
  name: 'Ingeniería Industrial',
  url: 'https://galileo.edu/industrial',
  faculty: 'FISICC',
  modalities: ['presencial_vespertina']
};

const profile: ProfileResponse = {
  archetype: 'Constructor de Sistemas',
  why: 'Cuando decidiste automatizar el proceso, mostraste inclinación constructora.',
  primaryCareer: 'sistemas',
  altCareer: 'industrial',
  realityCheck: 'El primer año es intensivo pero factible con constancia.',
  yourReality: 'Trabajas mientras estudias: busca modalidades vespertinas.'
};

const TOKEN = 'tok-1234';

function renderFull(overrides: Partial<ProfileResponse> = {}, rec: RecommendationContext = {}): string {
  return renderer.render('Ana Pérez', { ...profile, ...overrides }, [primary, alt], rec, TOKEN);
}

describe('EmailTemplateRenderer', () => {
  it('renders the core profile content', () => {
    const html = renderFull();
    expect(html).toContain('Constructor de Sistemas');
    expect(html).toContain('Ingeniería en Sistemas');
    expect(html).toContain('Ingeniería Industrial');
    expect(html).toContain('Hola Ana,'); // solo el primer nombre
  });

  it('escapes HTML in dynamic content (anti-XSS)', () => {
    const html = renderFull({ archetype: '<script>alert(1)</script>' });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('escapes quotes and ampersands in the why statement', () => {
    const html = renderFull({ why: 'Elegiste "A" & "B" para resolver el <caso>.' });
    expect(html).toContain('&quot;A&quot; &amp; &quot;B&quot;');
    expect(html).toContain('&lt;caso&gt;');
  });

  it('embeds the tracking token in the pixel and career links', () => {
    const html = renderFull();
    expect(html).toContain(`t=${TOKEN}`);
    expect(html).toContain(`utm_campaign=${TOKEN}`);
  });

  it('includes the legal disclosure (tracking + minors + privacy)', () => {
    const html = renderFull();
    expect(html).toMatch(/aperturas y clics/i);
    expect(html).toMatch(/menor de edad/i);
    expect(html).toMatch(/Aviso de Privacidad/i);
  });

  it('renders "Tu situación" only when yourReality is present', () => {
    expect(renderFull({ yourReality: 'nota' })).toContain('Tu situación');
    expect(renderFull({ yourReality: null })).not.toContain('Tu situación');
  });

  it('renders the recommendations section only when there are items', () => {
    expect(renderFull({}, {})).not.toContain('Pensado para tu situación');
    expect(renderFull({}, { vibe: 'Enfócate en proyectos' })).toContain('Pensado para tu situación');
  });

  it('falls back to the empty-state email when profile or careers are missing', () => {
    const noProfile = renderer.render('Ana', undefined, [primary, alt], {}, TOKEN);
    const noCareers = renderer.render('Ana', profile, null, {}, TOKEN);
    expect(noProfile).toContain('está siendo procesado');
    expect(noCareers).toContain('está siendo procesado');
    // El estado vacío no debe filtrar el pixel de tracking
    expect(noProfile).not.toContain(`t=${TOKEN}`);
  });

  it('omits the career CTA when the URL is empty', () => {
    const noUrl: CareerPresentation = { ...primary, url: '' };
    const html = renderer.render('Ana', profile, [noUrl, { ...alt, url: '' }], {}, TOKEN);
    expect(html).not.toContain('Explorar carrera');
  });
});
