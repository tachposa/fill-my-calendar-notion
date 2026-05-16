const SPOTIFY_API = "https://api.spotify.com/v1";
const LISTENING_WINDOW_DAYS = 30;
const LISTENING_WINDOW_MS = LISTENING_WINDOW_DAYS * 24 * 60 * 60 * 1000;
const MAX_TRACKS = 100;

type SpotifyArtist = { name: string };
type SpotifyTrack = {
	id: string;
	name: string;
	artists: SpotifyArtist[];
	album: { name: string };
	external_urls: { spotify?: string };
};
type PlayHistoryItem = {
	played_at: string;
	track: SpotifyTrack;
};
type RecentlyPlayedResponse = {
	items: PlayHistoryItem[];
	cursors?: { before?: string; after?: string };
};

export type AggregatedTrack = {
	id: string;
	name: string;
	artists: string;
	album: string;
	playCount: number;
	lastPlayedAt: string;
	spotifyUrl: string;
};

export async function fetchTopTracksLast30Days(
	accessToken: string,
	wait: () => Promise<void>,
): Promise<AggregatedTrack[]> {
	const afterMs = Date.now() - LISTENING_WINDOW_MS;
	const playCounts = new Map<
		string,
		AggregatedTrack & { lastPlayedMs: number }
	>();

	let beforeCursor: string | undefined;

	for (;;) {
		const url = new URL(`${SPOTIFY_API}/me/player/recently-played`);
		url.searchParams.set("limit", "50");
		if (beforeCursor) {
			url.searchParams.set("before", beforeCursor);
		} else {
			url.searchParams.set("after", String(afterMs));
		}

		await wait();
		const response = await fetch(url, {
			headers: { Authorization: `Bearer ${accessToken}` },
		});

		if (!response.ok) {
			const body = await response.text();
			throw new Error(
				`Spotify API error ${response.status}: ${body || response.statusText}`,
			);
		}

		const data = (await response.json()) as RecentlyPlayedResponse;
		if (data.items.length === 0) {
			break;
		}

		let reachedOlderThanWindow = false;

		for (const item of data.items) {
			const playedMs = new Date(item.played_at).getTime();
			if (playedMs < afterMs) {
				reachedOlderThanWindow = true;
				continue;
			}

			const track = item.track;
			const existing = playCounts.get(track.id);
			if (existing) {
				existing.playCount += 1;
				if (playedMs > existing.lastPlayedMs) {
					existing.lastPlayedMs = playedMs;
					existing.lastPlayedAt = item.played_at;
				}
			} else {
				playCounts.set(track.id, {
					id: track.id,
					name: track.name,
					artists: track.artists.map((a) => a.name).join(", "),
					album: track.album.name,
					playCount: 1,
					lastPlayedAt: item.played_at,
					lastPlayedMs: playedMs,
					spotifyUrl: track.external_urls.spotify ?? "",
				});
			}
		}

		const nextBefore = data.cursors?.before;
		if (reachedOlderThanWindow || !nextBefore || nextBefore === beforeCursor) {
			break;
		}
		beforeCursor = nextBefore;
	}

	return [...playCounts.values()]
		.sort((a, b) => {
			if (b.playCount !== a.playCount) {
				return b.playCount - a.playCount;
			}
			return b.lastPlayedMs - a.lastPlayedMs;
		})
		.slice(0, MAX_TRACKS)
		.map(({ lastPlayedMs: _, ...track }) => track);
}
