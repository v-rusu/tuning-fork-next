/**
 * The numbered Sources list of a page that shows parts of songs from several
 * artist files, and the numbers each part cites.
 *
 * A part cites the sources of its song entry: ids of its own artist's
 * `sources`, looked up only there. The same id means different pages in
 * different files (`pg-rig-rundown`), and one page can have different ids,
 * so the list has one entry per URL (exact string), never one per id.
 *
 * Pure code with relative imports only, so the tests load it directly.
 */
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

export interface PageSources {
  sources: PageSource[];
  /** The numbers each part cites, ascending, each once. */
  cites: Map<SongPart, number[]>;
}

/**
 * The Sources list of a page showing these parts, in the order the page shows
 * them: numbered from 1 in the order of first citation, going through the
 * parts in order and each entry's `sources` in order.
 */
export function pageSources(parts: SongPart[]): PageSources {
  const byUrl = new Map<string, PageSource>();
  const cites = new Map<SongPart, number[]>();
  for (const part of parts) {
    const numbers = part.song.sources.map((id) => {
      const source = part.artist.sources.find((candidate) => candidate.id === id);
      if (!source) throw new Error(`${part.artist.file}: song "${part.song.title}" cites "${id}", which is not a source of this file`);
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
    cites.set(part, [...new Set(numbers)].sort((a, b) => a - b));
  }
  return { sources: [...byUrl.values()], cites };
}
