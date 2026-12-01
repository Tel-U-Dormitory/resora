import { expect, test } from "bun:test";
import { localMigrationTarget } from "./migrate-local";

const url = "postgresql://runtime:synthetic@127.0.0.1:5432/resora";
const env = { NODE_ENV: "development", DATABASE_URL: url };

test("uses the runtime endpoint and supports a separate migration role on the same database", () => {
	expect(localMigrationTarget(env)).toMatchObject({
		key: "DATABASE_URL",
		credentials: {
			host: "127.0.0.1",
			port: 5432,
			database: "resora",
			user: "runtime",
			ssl: false,
		},
	});
	expect(
		localMigrationTarget({
			...env,
			DIRECT_DB_URL: "postgres://migrator:synthetic%40local@127.0.0.1/resora",
		}),
	).toMatchObject({
		key: "DIRECT_DB_URL",
		runtime: { user: "runtime" },
		credentials: { user: "migrator", password: "synthetic@local" },
	});
});

test.each([
	"postgresql://runtime:synthetic@db.synthetic.supabase.co:5432/resora",
	"postgresql://runtime:synthetic@10.0.0.10:5432/resora",
	"postgresql://runtime:synthetic@localhost:5432/resora",
	"postgresql://runtime:synthetic@127.0.0.1.example.invalid:5432/resora",
	"postgresql://runtime:synthetic@127.0.0.1:6543/resora",
	"postgresql://runtime:synthetic@127.0.0.1:5432/postgres",
	`${url}?host=remote.invalid`,
	`${url}?sslmode=require`,
	`${url}#fragment`,
	"postgresql://runtime@127.0.0.1:5432/resora",
	"postgresql://runtime:%00@127.0.0.1:5432/resora",
	"not-a-database-url",
])("rejects unsafe targets in either connection URL (%s)", (target) => {
	expect(() =>
		localMigrationTarget({ ...env, DATABASE_URL: target, DIRECT_DB_URL: url }),
	).toThrow("LOCAL_MIGRATION_INVALID_DATABASE_URL");
	expect(() => localMigrationTarget({ ...env, DIRECT_DB_URL: target })).toThrow(
		"LOCAL_MIGRATION_INVALID_DIRECT_DB_URL",
	);
});

test("requires development mode even with loopback URLs", () => {
	for (const NODE_ENV of ["production", "test"]) {
		expect(() => localMigrationTarget({ ...env, NODE_ENV })).toThrow(
			"LOCAL_MIGRATION_REQUIRES_DEVELOPMENT",
		);
	}
});
