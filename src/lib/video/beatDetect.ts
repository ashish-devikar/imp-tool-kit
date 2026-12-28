export interface AudioAnalysisResult {
  durationSec: number;
  bpm: number;
  beatTimes: number[];
  waveform: number[];
}

/** Pure peak detector over an RMS energy array — easily unit-testable */
export function detectPeaksFromEnergy(
  energies: number[],
  windowSec: number,
  minSpacingSec = 0.28
): { beatTimes: number[]; bpm: number } {
  if (energies.length < 4) return { beatTimes: [], bpm: 120 };

  const mean = energies.reduce((s, v) => s + v, 0) / energies.length;
  const variance = energies.reduce((s, v) => s + (v - mean) ** 2, 0) / energies.length;
  const std = Math.sqrt(variance);
  const threshold = mean + Math.max(std * 0.65, mean * 0.15);

  const beatTimes: number[] = [];
  let lastBeatTime = -minSpacingSec;

  for (let i = 1; i < energies.length - 1; i++) {
    const val = energies[i];
    const t = i * windowSec;
    if (
      val > threshold &&
      val >= energies[i - 1] &&
      val >= energies[i + 1] &&
      t - lastBeatTime >= minSpacingSec
    ) {
      beatTimes.push(Number(t.toFixed(3)));
      lastBeatTime = t;
    }
  }

  // Estimate BPM from median inter-beat interval
  let bpm = 120;
  if (beatTimes.length >= 3) {
    const diffs: number[] = [];
    for (let i = 1; i < beatTimes.length; i++) {
      const d = beatTimes[i] - beatTimes[i - 1];
      if (d >= 0.3 && d <= 1.25) diffs.push(d);
    }
    if (diffs.length > 0) {
      diffs.sort((a, b) => a - b);
      const med = diffs[Math.floor(diffs.length / 2)];
      bpm = Math.round(60 / med);
      while (bpm < 72) bpm *= 2;
      while (bpm > 175) bpm = Math.round(bpm / 2);
    }
  }

  return { beatTimes, bpm };
}

export function buildWaveformPeaks(samples: Float32Array, bins = 96): number[] {
  if (!samples.length) return [];
  const step = Math.max(1, Math.floor(samples.length / bins));
  const raw: number[] = [];
  let maxVal = 0.001;
  for (let i = 0; i < bins; i++) {
    const start = i * step;
    const end = Math.min(samples.length, start + step);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const a = Math.abs(samples[j]);
      if (a > peak) peak = a;
    }
    if (peak > maxVal) maxVal = peak;
    raw.push(peak);
  }
  return raw.map((v) => Number((v / maxVal).toFixed(3)));
}

export async function analyzeAudioFile(file: Blob): Promise<AudioAnalysisResult> {
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    const channel = buf.getChannelData(0);
    const windowSec = 0.05; // 50ms energy window
    const winSamples = Math.max(128, Math.floor(buf.sampleRate * windowSec));
    const maxAnalyzeSec = Math.min(buf.duration, 180); // cap heavy scan at 3 min
    const maxSamples = Math.min(channel.length, Math.floor(maxAnalyzeSec * buf.sampleRate));

    const energies: number[] = [];
    for (let start = 0; start < maxSamples; start += winSamples) {
      const end = Math.min(maxSamples, start + winSamples);
      let sumSq = 0;
      for (let i = start; i < end; i++) {
        sumSq += channel[i] * channel[i];
      }
      energies.push(Math.sqrt(sumSq / Math.max(1, end - start)));
    }

    const { beatTimes, bpm } = detectPeaksFromEnergy(energies, windowSec, 0.3);
    const waveform = buildWaveformPeaks(channel, 96);

    return {
      durationSec: buf.duration,
      bpm,
      beatTimes,
      waveform,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}
