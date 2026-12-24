import { TRPCError } from "@trpc/server";

/** Kode pesan diterjemahkan menjadi kalimat oleh `apps/web/src/lib/admin-errors.ts`. */
export function fail(code: TRPCError["code"], message: string): never {
	throw new TRPCError({ code, message });
}
