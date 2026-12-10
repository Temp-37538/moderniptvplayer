import assert from "node:assert/strict";
import { test } from "node:test";
import type { DehydratedState } from "@tanstack/react-query";
import { withoutSessionToken } from "./session-state.ts";

function stateWith(data: unknown): DehydratedState {
	return {
		mutations: [],
		queries: [
			{
				queryKey: ["session"],
				queryHash: '["session"]',
				state: {
					data,
					dataUpdateCount: 1,
					dataUpdatedAt: 1,
					error: null,
					errorUpdateCount: 0,
					errorUpdatedAt: 0,
					fetchFailureCount: 0,
					fetchFailureReason: null,
					fetchMeta: null,
					isInvalidated: false,
					status: "success",
					fetchStatus: "idle",
				},
			},
		],
	};
}

test("removes the session token and keeps the rest", () => {
	const data = {
		session: { id: "s1", token: "secret", userId: "u1" },
		user: { id: "u1", name: "Ann" },
	};
	const [query] = withoutSessionToken(stateWith(data)).queries;
	assert.deepEqual(query?.state.data, {
		session: { id: "s1", userId: "u1" },
		user: { id: "u1", name: "Ann" },
	});
	assert.equal(data.session.token, "secret");
});

test("leaves other data untouched", () => {
	for (const data of [null, "text", { items: [1] }, { session: null }]) {
		const [query] = withoutSessionToken(stateWith(data)).queries;
		assert.deepEqual(query?.state.data, data);
	}
});
