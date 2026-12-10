import { auth } from "@moderniptvplayer/auth";
import { ensureSession } from "@better-auth-ui/react/server";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getQueryClient } from "@/lib/query-client";
import { withoutSessionToken } from "@/lib/session-state";
import { fetchPlaylists } from "@/server/queries";
import Sidebar from "./sidebar";

export async function AsyncSidebar({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	// The session goes into the cache sent to the browser: the account avatar
	// renders the same on the server and on the client.
	const queryClient = getQueryClient();
	const session = await ensureSession(queryClient, auth, {
		headers: await headers(),
	});
	if (!session?.user.id) {
		redirect("/auth/sign-in");
	}

	const playlists = await fetchPlaylists();

	return (
		<HydrationBoundary state={withoutSessionToken(dehydrate(queryClient))}>
			<Sidebar playlists={playlists}>{children}</Sidebar>
		</HydrationBoundary>
	);
}
