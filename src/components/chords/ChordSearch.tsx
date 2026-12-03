import type { RootNote, ChordQuality } from '@/lib/data/chords';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface ChordSearchProps {
  searchQuery: string;
  selectedRoot: RootNote | '';
  selectedQuality: ChordQuality | '';
  onSearchChange: (query: string) => void;
  onRootChange: (root: RootNote | '') => void;
  onQualityChange: (quality: ChordQuality | '') => void;
  /** The roots and chord types the chart list contains, labelled in the page's language. */
  rootOptions: Option<RootNote>[];
  qualityOptions: Option<ChordQuality>[];
  /** `chords.search`: label, placeholder, root, type, allRoots, allTypes. */
  messages: { chords: { search: Record<string, string> } };
}

export function ChordSearch({
  searchQuery,
  selectedRoot,
  selectedQuality,
  onSearchChange,
  onRootChange,
  onQualityChange,
  rootOptions,
  qualityOptions,
  messages,
}: ChordSearchProps) {
  const t = (key: string) => messages.chords.search[key] ?? key;

  return (
    <div className="card mb-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {/* Search input */}
        <div>
          <label
            htmlFor="chord-search"
            className="block text-sm font-medium text-text-secondary mb-2"
          >
            {t('label')}
          </label>
          <input
            id="chord-search"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('placeholder')}
            className="w-full bg-tuner-card text-white rounded-lg px-4 py-2 border border-tuner-faded/50 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Root note filter */}
        <div>
          <label
            htmlFor="root-filter"
            className="block text-sm font-medium text-text-secondary mb-2"
          >
            {t('root')}
          </label>
          <select
            id="root-filter"
            value={selectedRoot}
            onChange={(e) => onRootChange(e.target.value as RootNote | '')}
            className="w-full bg-tuner-card text-white rounded-lg px-4 py-2 border border-tuner-faded/50 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">{t('allRoots')}</option>
            {rootOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Quality filter */}
        <div>
          <label
            htmlFor="quality-filter"
            className="block text-sm font-medium text-text-secondary mb-2"
          >
            {t('type')}
          </label>
          <select
            id="quality-filter"
            value={selectedQuality}
            onChange={(e) => onQualityChange(e.target.value as ChordQuality | '')}
            className="w-full bg-tuner-card text-white rounded-lg px-4 py-2 border border-tuner-faded/50 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">{t('allTypes')}</option>
            {qualityOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
