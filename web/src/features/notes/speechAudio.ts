export async function decodeSpeech(audio: Blob) {
  const context = new OfflineAudioContext(1, 1, 16000);
  const buffer = await context.decodeAudioData(await audio.arrayBuffer());
  const samples = buffer.getChannelData(0);
  if (
    samples.length < 8000 ||
    !samples.some((sample) => Math.abs(sample) > 0.005)
  )
    throw Error();
  return samples;
}

export function createSpeechWorker() {
  return new Worker(new URL("./speech.worker.ts", import.meta.url), {
    type: "module",
  });
}
