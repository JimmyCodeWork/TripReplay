import { type PlaceMatch, type PlaceSearch, parseLocation } from "@tripreplay/app";
import type { Translate } from "@tripreplay/i18n";
import { useEffect, useId, useState } from "react";
import styles from "./PlaceSearchBox.module.css";

export interface PlaceSearchBoxProps {
  readonly search: PlaceSearch;
  readonly t: Translate;
  /** Called with the chosen place; `name` is empty for bare coordinates. */
  readonly onSelect: (place: { readonly location: LonLat; readonly name: string }) => void;
  /** Places already in the trip, offered first when their name matches, to add a place again. */
  readonly known?: readonly { readonly name: string; readonly location: LonLat }[] | undefined;
  /**
   * Opens a map short link with the network, after asking the user, and gives the full link it
   * leads to; undefined when the user declined, and a rejection when it could not be opened.
   * Absent where short links cannot be opened (the Web application), which asks for the full link.
   */
  readonly openShortLink?: ((url: string) => Promise<string | undefined>) | undefined;
}

/** Places of the trip shown above the map's results. */
const KNOWN_RESULTS = 3;

/** The trip's places whose name contains the query, each place once. */
function knownMatches(known: PlaceSearchBoxProps["known"], query: string) {
  const text = query.trim().toLocaleLowerCase();
  if (!known || text === "") return [];
  const seen = new Set<string>();
  const out: { readonly name: string; readonly location: LonLat }[] = [];
  for (const place of known) {
    const key = `${place.name}|${place.location.lon.toFixed(5)}|${place.location.lat.toFixed(5)}`;
    if (seen.has(key) || !place.name.toLocaleLowerCase().includes(text)) continue;
    seen.add(key);
    out.push(place);
    if (out.length === KNOWN_RESULTS) break;
  }
  return out;
}

type Results =
  | { readonly kind: "none" }
  | { readonly kind: "places"; readonly places: readonly PlaceMatch[] }
  | { readonly kind: "coordinates"; readonly location: LonLat; readonly name: string }
  | { readonly kind: "shortLink"; readonly url: string }
  | { readonly kind: "opening" }
  | { readonly kind: "notOpened" };

type LonLat = PlaceMatch["location"];

/** Coordinates to five decimals (about 1 m), as text so that number formatting does not shorten them. */
const coordinate = (value: number) => String(Math.round(value * 1e5) / 1e5);

/**
 * Finds a place in the downloaded maps, or reads pasted coordinates and map links
 * (ADR 0006, decision 4). Nothing leaves the device.
 */
export function PlaceSearchBox({ search, t, onSelect, known, openShortLink }: PlaceSearchBoxProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results>({ kind: "none" });
  const listId = useId();

  useEffect(() => {
    const text = query.trim();
    if (text === "") {
      setResults({ kind: "none" });
      return;
    }
    const pasted = parseLocation(text);
    if (pasted.kind === "location") {
      setResults({ kind: "coordinates", location: pasted.location, name: pasted.name ?? "" });
      return;
    }
    if (pasted.kind === "shortLink") {
      setResults({ kind: "shortLink", url: pasted.url });
      return;
    }
    let current = true;
    void search.search(text, 8).then((places) => {
      if (current) setResults({ kind: "places", places });
    });
    return () => {
      current = false;
    };
  }, [query, search]);

  const fromTrip = results.kind === "places" ? knownMatches(known, query) : [];

  const choose = (location: LonLat, name: string) => {
    onSelect({ location, name });
    setQuery("");
  };

  /** Opens the short link, then reads the place from the full link as if it had been pasted. */
  const open = async (url: string) => {
    if (!openShortLink) return;
    setResults({ kind: "opening" });
    let full: string | undefined;
    try {
      full = await openShortLink(url);
    } catch {
      setResults({ kind: "notOpened" });
      return;
    }
    // Declined: the link stays offered.
    if (full === undefined) return setResults({ kind: "shortLink", url });
    const place = parseLocation(full);
    if (place.kind === "location")
      setResults({ kind: "coordinates", location: place.location, name: place.name ?? "" });
    else setResults({ kind: "notOpened" });
  };

  return (
    <div className={styles.box}>
      <input
        className={styles.input}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("search.label")}
        aria-label={t("search.label")}
        aria-controls={listId}
      />
      <ul id={listId} className={styles.results}>
        {results.kind === "shortLink" &&
          (openShortLink ? (
            <li>
              <button type="button" className={styles.result} onClick={() => void open(results.url)}>
                <span className={styles.label}>{t("search.openShortLink")}</span>
              </button>
            </li>
          ) : (
            <li className={styles.note}>{t("search.shortLink")}</li>
          ))}
        {results.kind === "opening" && <li className={styles.note}>{t("search.openingShortLink")}</li>}
        {results.kind === "notOpened" && <li className={styles.note}>{t("search.shortLinkFailed")}</li>}
        {results.kind === "coordinates" && (
          <li>
            <button type="button" className={styles.result} onClick={() => choose(results.location, results.name)}>
              <span className={styles.label}>
                {results.name ||
                  t("search.coordinates", {
                    lat: coordinate(results.location.lat),
                    lon: coordinate(results.location.lon),
                  })}
              </span>
            </button>
          </li>
        )}
        {fromTrip.map((place) => (
          <li key={`trip|${place.name}|${place.location.lon}|${place.location.lat}`}>
            <button type="button" className={styles.result} onClick={() => choose(place.location, place.name)}>
              <span className={styles.label}>{place.name}</span>
              <span className={styles.secondary}>{t("search.inTrip")}</span>
            </button>
          </li>
        ))}
        {results.kind === "places" && results.places.length === 0 && fromTrip.length === 0 && (
          <li className={styles.note}>{t("search.noResults")}</li>
        )}
        {results.kind === "places" &&
          results.places.map((place) => (
            <li key={`${place.label}|${place.location.lon}|${place.location.lat}`}>
              <button type="button" className={styles.result} onClick={() => choose(place.location, place.label)}>
                <span className={styles.label}>{place.label}</span>
                {place.name !== place.label && <span className={styles.secondary}>{place.name}</span>}
              </button>
            </li>
          ))}
      </ul>
    </div>
  );
}
