// Simulação em lote e relatórios (spec, seção 12). Fica fora do `pnpm test`:
// `puzzle:report` (Etapa 3), `simulate` e `simulate:check` (Etapa 4).
export const PACKAGE_NAME = '@who-made-the-mess/sim'
export * from './batch.ts'
export * from './puzzle-report.ts'
export * from './simulate.ts'
export * from './summary.ts'
