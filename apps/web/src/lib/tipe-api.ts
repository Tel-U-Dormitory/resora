import type { AppRouter } from "@resora/api/routers/index";
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";

/** Bentuk jawaban dan masukan tiap prosedur API. Turunkan tipe layar dari sini. */
export type Keluaran = inferRouterOutputs<AppRouter>;
export type Masukan = inferRouterInputs<AppRouter>;
