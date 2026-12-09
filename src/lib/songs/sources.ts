/**
 * The numbered Sources list of a page that shows things from several artist
 * files, and the numbers each of them cites: parts of songs on the song and
 * band pages, and the gear of the band's guitarists on a band page.
 *
 * A part cites the sources of its song entry, a gear entry its own `sources`:
 * ids of its own artist's `sources`, looked up only there. The same id means
 * different pages in different files (`pg-rig-rundown`), and one page can have
 * different ids, so the list has one entry per URL (exact string), never one
 * per id.
 *
 * The parts are numbered first, then the gear. So the numbers of the parts do
 * not depend on the gear: a page that adds gear after its parts keeps every
 * number its parts had, a gear entry that cites a URL a part cited shows that
 * part's number, and a URL no part cited gets the next number.
 *
 * Pure code with relative imports only, so the tests load it directly.
 */
import { gearName, type Artist, type ArtistGear } from '../data/artistModel';
import type { SongPart } from './catalogue';

export interface PageSource {
  /** 1-based, in the order of first citation on the page. */
  number: number;
  url: string;
  /** Title, publisher, read date and language as the file of the first citation gives them. */
  title: string;
  publisher: string;
  read: string;
  language?: string;
}

/** A gear entry on a page, with the guitarist whose file lists it. */
export interface PageGear {
  artist: Artist;
  /** The entry itself; its sources are ids of `artist.sources`. */
  gear: ArtistGear;
}

export interface PageSources {
  sources: PageSource[];
  /** The numbers each part cites, ascending, each once. */
  cites: Map<SongPart, number[]>;
  /** The numbers each gear entry cites, ascending, each once; empty when no gear is given (the song pages). */
  gearCites: Map<PageGear, number[]>;
}

/**
 * The Sources list of a page showing these parts and this gear, each in the
 * order the page shows them: numbered from 1 in the order of first citation,
 * going through the parts in order and each entry's `sources` in order, then
 * through the gear the same way. Throws, naming the file and the entry, for an
 * id that is not a source of the entry's own file.
 */
export function pageSources(parts: SongPart[], gear: PageGear[] = []): PageSources {
  const byUrl = new Map<string, PageSource>();

  /** The numbers of these ids of the artist's file, each new URL numbered next; `what` names the entry in the error. */
  const numbersOf = (artist: Artist, ids: string[], what: () => string): number[] => {
    const numbers = ids.map((id) => {
      const source = artist.sources.find((candidate) => candidate.id === id);
      if (!source) throw new Error(`${artist.file}: ${what()} cites "${id}", which is not a source of this file`);
      let entry = byUrl.get(source.url);
      if (!entry) {
        entry = {
          number: byUrl.size + 1,
          url: source.url,
          title: source.title,
          publisher: source.publisher,
          read: source.read,
          ...(source.language !== undefined && { language: source.language }),
        };
        byUrl.set(source.url, entry);
      }
      return entry.number;
    });
    return [...new Set(numbers)].sort((a, b) => a - b);
  };

  const cites = new Map<SongPart, number[]>();
  for (const part of parts) {
    cites.set(part, numbersOf(part.artist, part.song.sources, () => `song "${part.song.title}"`));
  }
  const gearCites = new Map<PageGear, number[]>();
  for (const item of gear) {
    const index = item.artist.gear.indexOf(item.gear);
    gearCites.set(item, numbersOf(item.artist, item.gear.sources, () => `gear[${index}] "${gearName(item.gear)}"`));
  }
  return { sources: [...byUrl.values()], cites, gearCites };
}
