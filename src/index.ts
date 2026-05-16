import { Worker } from "@notionhq/workers";
import * as Builder from "@notionhq/workers/builder";
import * as Schema from "@notionhq/workers/schema";
import { fetchTopTracksLast30Days } from "./spotify.js";

const worker = new Worker();
export default worker;

const spotifyAuth = worker.oauth("spotifyAuth", {
	name: "spotify",
	authorizationEndpoint: "https://accounts.spotify.com/authorize",
	tokenEndpoint: "https://accounts.spotify.com/api/token",
	scope: "user-read-recently-played",
	clientId: process.env.SPOTIFY_CLIENT_ID ?? "",
	clientSecret: process.env.SPOTIFY_CLIENT_SECRET ?? "",
});

const topTracks = worker.database("topTracks", {
	type: "managed",
	initialTitle: "Spotify Top Tracks",
	primaryKeyProperty: "Track ID",
	schema: {
		properties: {
			"Track Name": Schema.title(),
			"Track ID": Schema.richText(),
			Artists: Schema.richText(),
			Album: Schema.richText(),
			"Play Count": Schema.number(),
			Rank: Schema.number(),
			"Spotify URL": Schema.url(),
			"Last Played": Schema.date(),
		},
	},
});

// Spotify Web API: rolling 30s window; stay conservative for sync + pagination.
const spotifyApi = worker.pacer("spotifyApi", {
	allowedRequests: 5,
	intervalMs: 1000,
});

worker.sync("topTracksSync", {
	database: topTracks,
	mode: "replace",
	schedule: "1h",
	execute: async () => {
		const accessToken = await spotifyAuth.accessToken();
		const tracks = await fetchTopTracksLast30Days(
			accessToken,
			() => spotifyApi.wait(),
		);

		return {
			changes: tracks.map((track, index) => ({
				type: "upsert" as const,
				key: track.id,
				properties: {
					"Track Name": Builder.title(track.name),
					"Track ID": Builder.richText(track.id),
					Artists: Builder.richText(track.artists),
					Album: Builder.richText(track.album),
					"Play Count": Builder.number(track.playCount),
					Rank: Builder.number(index + 1),
					"Last Played": Builder.date(
						track.lastPlayedAt.slice(0, 10),
					),
					...(track.spotifyUrl
						? { "Spotify URL": Builder.url(track.spotifyUrl) }
						: {}),
				},
			})),
			hasMore: false,
		};
	},
});
