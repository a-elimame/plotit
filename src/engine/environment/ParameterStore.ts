

import type { ParameterInfo } from '../compiler/SemanticAnalyzer.ts';

export interface Parameter {
  name: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  step: number;
}

export interface ParameterOptions {
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
}

const DEFAULT_OPTIONS = {
  min: -10,
  max: 10,
  step: 0.1,
  defaultValue: 1,
};

export default class ParameterStore {
  private parameters: Map<string, Parameter>;

  constructor() {
    this.parameters = new Map();
  }

  register(
    name: string,
    options: ParameterOptions = {}
  ): Parameter {

    const existing = this.parameters.get(name);

    if (existing) {
      return { ...existing };
    }

    const parameter = this.createParameter(name, options);

    this.parameters.set(name, parameter);

    return { ...parameter };
  }

  registerMany(parameters: readonly ParameterInfo[]): void {
    for (const parameter of parameters) {
      this.register(parameter.name, {
        defaultValue: parameter.defaultValue,
      });
    }
  }

  private createParameter(
    name: string,
    options: ParameterOptions
  ): Parameter {

    const min = options.min ?? DEFAULT_OPTIONS.min;
    const max = options.max ?? DEFAULT_OPTIONS.max;
    const step = options.step ?? DEFAULT_OPTIONS.step;
    const defaultValue =
      options.defaultValue ?? DEFAULT_OPTIONS.defaultValue;

    if (!name.trim()) {
      throw new Error('Parameter name cannot be empty.');
    }

    if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
      throw new Error(`Invalid range for parameter '${name}'.`);
    }

    if (!Number.isFinite(step) || step <= 0) {
      throw new Error(`Invalid step for parameter '${name}'.`);
    }

    if (!Number.isFinite(defaultValue)) {
      throw new Error(`Invalid default value for parameter '${name}'.`);
    }

    const initialValue = options.value ?? defaultValue;

    return {
      name,
      min,
      max,
      step,
      defaultValue: this.normalizeValue(initialValue, min, max, step),
      value: this.normalizeValue(initialValue, min, max, step),
    };
  }

  private normalizeValue(
    value: number,
    min: number,
    max: number,
    step: number
  ): number {

    if (!Number.isFinite(value)) {
      throw new Error('Parameter value must be a finite number.');
    }

    const clamped = Math.max(min, Math.min(max, value));

    const steps = Math.round((clamped - min) / step);

    const normalized = min + steps * step;

    return Number(
      Math.max(min, Math.min(max, normalized)).toFixed(12)
    );
  }

  get(name: string): Parameter | undefined {
    const parameter = this.parameters.get(name);

    return parameter ? { ...parameter } : undefined;
  }

  getValue(name: string): number | undefined {
    return this.parameters.get(name)?.value;
  }

  has(name: string): boolean {
    return this.parameters.has(name);
  }

  setValue(name: string, value: number): boolean {
    const parameter = this.parameters.get(name);

    if (!parameter) {
      return false;
    }

    parameter.value = this.normalizeValue(
      value,
      parameter.min,
      parameter.max,
      parameter.step
    );

    return true;
  }

  configure(
    name: string,
    options: Pick<ParameterOptions, 'min' | 'max' | 'step'>
  ): boolean {

    const parameter = this.parameters.get(name);

    if (!parameter) {
      return false;
    }

    const min = options.min ?? parameter.min;
    const max = options.max ?? parameter.max;
    const step = options.step ?? parameter.step;

    if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
      throw new Error(`Invalid range for parameter '${name}'.`);
    }

    if (!Number.isFinite(step) || step <= 0) {
      throw new Error(`Invalid step for parameter '${name}'.`);
    }

    parameter.min = min;
    parameter.max = max;
    parameter.step = step;

    parameter.value = this.normalizeValue(
      parameter.value,
      min,
      max,
      step
    );

    parameter.defaultValue = this.normalizeValue(
      parameter.defaultValue,
      min,
      max,
      step
    );

    return true;
  }

  reset(name: string): boolean {
    const parameter = this.parameters.get(name);

    if (!parameter) {
      return false;
    }

    parameter.value = parameter.defaultValue;

    return true;
  }

  resetAll(): void {
    for (const parameter of this.parameters.values()) {
      parameter.value = parameter.defaultValue;
    }
  }

  delete(name: string): boolean {
    return this.parameters.delete(name);
  }

  clear(): void {
    this.parameters.clear();
  }

  entries(): IterableIterator<[string, Parameter]> {
    const snapshot = [...this.parameters.entries()].map(
      ([name, parameter]) => [name, { ...parameter }] as [string, Parameter]
    );

    return snapshot[Symbol.iterator]();
  }

  values(): IterableIterator<Parameter> {
    const snapshot = [...this.parameters.values()].map(
      parameter => ({ ...parameter })
    );

    return snapshot[Symbol.iterator]();
  }

  get size(): number {
    return this.parameters.size;
  }

  toMap(): Map<string, Parameter> {
    return new Map(
      [...this.parameters.entries()].map(
        ([name, parameter]) => [name, { ...parameter }]
      )
    );
  }

  clone(): ParameterStore {
    const cloned = new ParameterStore();

    for (const [name, parameter] of this.parameters) {
      cloned.parameters.set(name, { ...parameter });
    }

    return cloned;
  }
}
