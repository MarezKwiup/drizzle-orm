import { fromDatabase } from 'src/dialects/mysql/introspect';
import type { DB } from 'src/utils';
import { expect, test } from 'vitest';

// A fake DB that records every query and fails the CHECK_CONSTRAINTS query the way
// SingleStore does (ER_NO_SUCH_TABLE). Every other query returns no rows.

const fakeDb = () => {
	const queries: string[] = [];
	const db: DB = {
		query: async <T>(sql: string) => {
			queries.push(sql);
			if (sql.includes('CHECK_CONSTRAINTS')) {
				throw new Error("Table 'INFORMATION_SCHEMA.CHECK_CONSTRAINTS' doesn't exist");
			}
			return [] as T[];
		},
	};
	return { db, queries };
};

test('singlestore introspection does not query CHECK_CONSTRAINTS', async () => {
	const { db, queries } = fakeDb();

	const res = await fromDatabase(db, 'drizzle', () => true, () => {}, () => {}, 'singlestore');
	expect(res.checks).toStrictEqual([]);
	expect(queries.length).toBeGreaterThan(0);
	expect(queries.some((q) => q.includes('CHECK_CONSTRAINTS'))).toBe(false);
});

test('mysql introspection still queries CHECK_CONSTRAINTS', async () => {
	const { db, queries } = fakeDb();

	await expect(fromDatabase(db, 'drizzle', () => true)).rejects.toThrow('CHECK_CONSTRAINTS');
	expect(queries.some((q) => q.includes('CHECK_CONSTRAINTS'))).toBe(true);
});
