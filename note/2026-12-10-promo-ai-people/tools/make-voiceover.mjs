/**
 * Makes the Amharic voice-over (../audio/voiceover.wav) with an Azure Speech
 * neural voice on the free F0 tier (decision "Promo videos with AI-made
 * people", point 6). Free: the 7 lines are about 300 characters; F0 allows
 * 500,000 a month and commercial use.
 *
 * For each shot in ../shots.json (and the end card) it synthesises the shot's
 * Amharic line, makes it faster (up to +15%) if it is longer than the shot,
 * and places it 0.3 s after the shot starts. The result is loudness-
 * normalised to -16 LUFS, the usual level for social video.
 *
 * Needs: env AZURE_SPEECH_REGION (for example "westeurope"). The key is never
 * in this file: in the cloud session it is the environment's network secret
 * for <region>.tts.speech.microsoft.com (header Ocp-Apim-Subscription-Key),
 * which the proxy adds; on your own computer, set AZURE_SPEECH_KEY.
 *
 * Usage: AZURE_SPEECH_REGION=westeurope node tools/make-voiceover.mjs [--voice am-ET-AmehaNeural]
 * Then: node tools/compose.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const kit = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(kit, 'shots.json'), 'utf8'));
const region = process.env.AZURE_SPEECH_REGION;
if (!region || !/^[a-z0-9]+$/.test(region)) {
  console.error('Set AZURE_SPEECH_REGION, for example westeurope.');
  process.exit(1);
}
const vi = process.argv.indexOf('--voice');
const VOICE = vi > 0 ? process.argv[vi + 1] : 'am-ET-MekdesNeural';
if (!/^am-ET-[A-Za-z]+Neural$/.test(VOICE)) { console.error(`Unknown voice ${VOICE}`); process.exit(1); }
const LEAD = 0.3; // seconds of quiet at the start of each shot
const TAIL = 0.2; // seconds of quiet kept before the next shot
const OUT = path.join(kit, 'audio');
const TMP = path.join(kit, 'build', 'voice');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

// Lines and where each starts.
const lines = [];
let t = 0;
for (const s of cfg.shots) { lines.push({ id: s.id, text: s.am, start: t, room: s.screen.duration }); t += s.screen.duration; }
lines.push({ id: 'end', text: `ኖድቢዝነስ። ${cfg.end.am} በነጻ ይጀምሩ።`, start: t, room: cfg.end.duration });
const total = t + cfg.end.duration;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function synth(text, rate, file) {
  const ssml = `<speak version="1.0" xml:lang="am-ET"><voice name="${VOICE}"><prosody rate="${rate}%">${esc(text)}</prosody></voice></speak>`;
  const ssmlFile = `${file}.ssml`;
  fs.writeFileSync(ssmlFile, ssml);
  const args = ['-sS', '--fail-with-body', '-m', '60', '-X', 'POST',
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    '-H', 'Content-Type: application/ssml+xml',
    '-H', 'X-Microsoft-OutputFormat: riff-24khz-16bit-mono-pcm',
    '-H', 'User-Agent: promo-kit',
    '--data-binary', `@${ssmlFile}`, '-o', file];
  // Outside the cloud session the key comes from the environment (never from a file in Git).
  if (process.env.AZURE_SPEECH_KEY) args.push('-H', `Ocp-Apim-Subscription-Key: ${process.env.AZURE_SPEECH_KEY}`);
  execFileSync('curl', args, { stdio: ['ignore', 'inherit', 'inherit'] });
}
const seconds = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

for (const l of lines) {
  l.file = path.join(TMP, `${l.id}.wav`);
  const fit = l.room - LEAD - TAIL;
  for (const rate of [0, 5, 10, 15]) {
    synth(l.text, rate, l.file);
    l.len = seconds(l.file);
    l.rate = rate;
    if (l.len <= fit) break;
  }
  const warn = l.len > l.room - LEAD - TAIL ? '  (longer than its shot!)' : '';
  console.log(`${l.id}: ${l.len.toFixed(2)} s of ${l.room} s, rate +${l.rate}%${warn}`);
}

// Place every line at its shot start and normalise the loudness.
const inputs = lines.flatMap((l) => ['-i', l.file]);
const parts = lines.map((l, i) => `[${i}:a]adelay=${Math.round((l.start + LEAD) * 1000)}:all=1[a${i}]`);
const mix = `${lines.map((_, i) => `[a${i}]`).join('')}amix=inputs=${lines.length}:normalize=0,apad,atrim=0:${total},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[out]`;
const dest = path.join(OUT, 'voiceover.wav');
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${parts.join(';')};${mix}`, '-map', '[out]', '-ac', '1', dest], { stdio: 'inherit' });
console.log(`Wrote ${path.relative(process.cwd(), dest)} (${seconds(dest).toFixed(1)} s, voice ${VOICE}).`);
