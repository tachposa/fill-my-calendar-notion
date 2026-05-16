export type ConcertLocation = {
	/** Human-readable place, e.g. `San Francisco,CA` or `Bangkok,TH` */
	city: string;
	/** ISO 3166-1 alpha-2, e.g. `US`, `TH` */
	countryCode?: string;
	radiusMiles: number;
	lat?: number;
	lng?: number;
};

/**
 * Concert search area from `.env`.
 * Set `CONCERT_CITY` (required). Optional: `CONCERT_COUNTRY`, `CONCERT_RADIUS_MILES`, `CONCERT_LAT`, `CONCERT_LNG`.
 */
export function getConcertLocation(): ConcertLocation {
	const city = process.env.CONCERT_CITY?.trim();
	if (!city) {
		throw new Error(
			"CONCERT_CITY is not set. Add it to .env (e.g. CONCERT_CITY=San Francisco,CA).",
		);
	}

	const countryCode = process.env.CONCERT_COUNTRY?.trim() || undefined;
	const radiusMiles = Number(process.env.CONCERT_RADIUS_MILES ?? "50");
	if (!Number.isFinite(radiusMiles) || radiusMiles <= 0) {
		throw new Error("CONCERT_RADIUS_MILES must be a positive number.");
	}

	const latRaw = process.env.CONCERT_LAT?.trim();
	const lngRaw = process.env.CONCERT_LNG?.trim();
	const lat = latRaw ? Number(latRaw) : undefined;
	const lng = lngRaw ? Number(lngRaw) : undefined;
	if (latRaw !== undefined && latRaw !== "" && !Number.isFinite(lat!)) {
		throw new Error("CONCERT_LAT must be a valid number.");
	}
	if (lngRaw !== undefined && lngRaw !== "" && !Number.isFinite(lng!)) {
		throw new Error("CONCERT_LNG must be a valid number.");
	}
	if ((lat === undefined) !== (lng === undefined)) {
		throw new Error("Set both CONCERT_LAT and CONCERT_LNG, or neither.");
	}

	return { city, countryCode, radiusMiles, lat, lng };
}
