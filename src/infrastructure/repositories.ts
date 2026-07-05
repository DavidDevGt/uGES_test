/*
 * Infrastructure: Repositories and Adapters
 * Implements: Dependency Inversion, Interface Segregation
 */

import type { Scenario, Career, CareerId } from '../domain/types';
import scenariosRaw from '../../content/scenarios/scenarios.json';
import careersRaw from '../../content/careers.json';

/* Repository interfaces */
export interface IScenarioRepository {
  getAll(): Promise<Scenario[]>;
  getById(id: string): Promise<Scenario | null>;
}

export interface ICareerRepository {
  getAll(): Promise<Career[]>;
  getById(id: CareerId): Promise<Career | null>;
}

/* Concrete implementations */
export class JsonFileScenarioRepository implements IScenarioRepository {
  async getAll(): Promise<Scenario[]> {
    return scenariosRaw as Scenario[];
  }

  async getById(id: string): Promise<Scenario | null> {
    const scenarios = await this.getAll();
    return scenarios.find(s => s.id === id) || null;
  }
}

export class JsonFileCareerRepository implements ICareerRepository {
  async getAll(): Promise<Career[]> {
    return careersRaw as Career[];
  }

  async getById(id: CareerId): Promise<Career | null> {
    const careers = await this.getAll();
    return careers.find(c => c.id === id) || null;
  }
}
