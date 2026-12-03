import { useState, useCallback } from 'react';
import { useTuner } from '@/hooks/useTuner';
import { TunerDisplay } from './TunerDisplay';
import { StringIndicator } from './StringIndicator';
import { MicrophoneButton } from './MicrophoneButton';
import { InstrumentSelector } from './InstrumentSelector';
import { TuningSelector } from './TuningSelector';
import {
  instruments,
  getDefaultTuning,
  type Instrument,
  type Tuning,
} from '@/lib/data/instruments';

interface HomeTunerProps {
  messages: { tuner: Record<string, any>; tunings: Record<string, any>; instruments: Record<string, any> };
}

/**
 * The microphone tuner of the home page: start and stop, the pitch meter, the
 * strings of the chosen tuning, and instrument and tuning selection. It opens on
 * the first instrument (guitar) in its default tuning, set when the state is
 * created rather than in an effect, so the server render already shows those
 * strings and the first client render matches it. The microphone is requested
 * only when the start button is clicked (`useTuner().startListening`).
 */
export function HomeTuner({ messages }: HomeTunerProps) {
  const [selectedInstrument, setSelectedInstrument] = useState<Instrument>(instruments[0]);
  const [selectedTuning, setSelectedTuning] = useState<Tuning>(() => getDefaultTuning(instruments[0]));

  const {
    isListening,
    hasPermission,
    error,
    currentPitch,
    startListening,
    stopListening,
  } = useTuner();

  const handleInstrumentChange = useCallback((instrument: Instrument) => {
    setSelectedInstrument(instrument);
    setSelectedTuning(getDefaultTuning(instrument));
  }, []);

  const handleTuningChange = useCallback((tuning: Tuning) => {
    setSelectedTuning(tuning);
  }, []);

  return (
    <div className="space-y-6">
      <MicrophoneButton
        isListening={isListening}
        hasPermission={hasPermission}
        error={error}
        onStart={startListening}
        onStop={stopListening}
        messages={messages}
      />

      <TunerDisplay pitch={currentPitch} isListening={isListening} messages={messages} />

      {/* Six string buttons need 328px: on phones they use the card's full width, padding included. */}
      <div className="-mx-4 sm:mx-0">
        <StringIndicator
          strings={selectedTuning.strings}
          activeNote={currentPitch?.note}
          activeOctave={currentPitch?.octave}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <InstrumentSelector
          value={selectedInstrument.id}
          onChange={handleInstrumentChange}
          messages={messages}
        />
        <TuningSelector
          tunings={selectedInstrument.tunings}
          value={selectedTuning.id}
          onChange={handleTuningChange}
          messages={messages}
        />
      </div>
    </div>
  );
}
