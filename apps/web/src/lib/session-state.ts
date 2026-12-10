import type { DehydratedState } from "@tanstack/react-query";

function stripToken(data: unknown): unknown {
	if (typeof data !== "object" || data === null || !("session" in data)) {
		return data;
	}
	const { session } = data;
	if (
		typeof session !== "object" ||
		session === null ||
		!("token" in session)
	) {
		return data;
	}
	const { token: _token, ...rest } = session;
	return { ...data, session: rest };
}

/**
 * The cache sent to the browser, without the session token: written into the
 * page, it would sit in its source. The browser asks for it on its own when
 * it needs it.
 */
export function withoutSessionToken(state: DehydratedState): DehydratedState {
	return {
		...state,
		queries: state.queries.map((query) => ({
			...query,
			state: { ...query.state, data: stripToken(query.state.data) },
		})),
	};
}
