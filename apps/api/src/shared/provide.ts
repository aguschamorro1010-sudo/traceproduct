import type { FactoryProvider, InjectionToken } from '@nestjs/common';

type Constructor<T, A extends unknown[]> = new (...args: A) => T;

/**
 * Registers a framework-free class. Use cases stay unaware of Nest, and the worker can build
 * them by hand.
 */
export const provide = <T, A extends unknown[]>(
  target: Constructor<T, A>,
  ...inject: { [K in keyof A]: InjectionToken }
): FactoryProvider<T> => ({
  provide: target,
  useFactory: (...dependencies: unknown[]) => new target(...(dependencies as A)),
  inject,
});
