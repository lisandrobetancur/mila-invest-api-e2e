/**
 * The steps a Gherkin step of a spec calls. Each step uses tasks, asks
 * questions and makes the assertions of one business outcome:
 *
 * ```ts
 * Entonces('la compra de 2 acciones de ISA debe quedar ejecutada', BuySteps.isFilled('ISA-CO', 2))
 * ```
 */
export * from './access/access';
export * from './control/control';
export * from './investing/investing';
export * from './market/market';
export * from './money/money';
export * from './platform/platform';
export * from './setup/setup';
export type { FieldError } from './shared';
export * from './tracking/tracking';
