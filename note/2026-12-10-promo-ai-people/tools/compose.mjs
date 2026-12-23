/**
 * Builds the promo video from the kit (free: ffmpeg only).
 *
 * For each shot in ../shots.json:
 *   - the real app recording (../screens/<clip>.mp4) is trimmed, sped up if
 *     asked, and placed where the phone's screen is;
 *   - if ../people/<shot id>.mp4 exists (an AI people clip whose phone screen
 *     is plain bright green), the green is keyed out and the app recording
 *     shows through it. Put the green screen's box in the shot's
 *     "screenBox" ({x,y,width,height} in the 1080×1920 frame) if it is not
 *     where "phoneScreen" says;
 *   - otherwise a draft frame (../build/frames/<shot id>.png, from
 *     make-frames.mjs) says which AI people shot goes there.
 * Then the end card, Amharic + English captions (burned in, and written as
 * captions/am.vtt and captions/en.vtt), the "AI-generated people" label, and
 * the audio: ../audio/voiceover.(wav|mp3|m4a) and/or ../audio/music.(mp3|m4a)
 * if present, otherwise silence.
 *
 * Output: ../build/nodbusiness-promo-am.mp4 (1080×1920, H.264, AAC).
 * Usage: node note/2026-12-10-promo-ai-people/tools/compose.mjs [--draft]
 *   --draft  ignore any people clips and use the draft frames.
 */
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const kit = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(kit, 'shots.json'), 'utf8'));
const DRAFT = process.argv.includes('--draft');
const { width: W, height: H } = cfg.size;
const FPS = 30;
const BUILD = path.join(kit, 'build');
const SEG = path.join(BUILD, 'segments');
fs.mkdirSync(SEG, { recursive: true });
fs.mkdirSync(path.join(kit, 'captions'), { recursive: true });
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const exists = (p) => fs.existsSync(p) && fs.statSync(p).size > 0;
const firstExisting = (base, exts) => exts.map((e) => `${base}.${e}`).find(exists);
const FADE = 0.25;

const segments = [];
let usedPeople = 0;
for (const shot of cfg.shots) {
  const s = shot.screen;
  const clip = path.join(kit, 'screens', `${s.clip}.mp4`);
  if (!exists(clip)) throw new Error(`Missing screen recording ${clip}: run tools/record-screens.mjs first`);
  const box = shot.screenBox ?? cfg.phoneScreen;
  const people = path.join(kit, 'people', `${shot.id}.mp4`);
  const out = path.join(SEG, `${shot.id}.mp4`);
  const d = shot.duration ?? s.duration;
  const screenChain = `[1:v]trim=start=${s.start}:duration=${(d * s.speed).toFixed(3)},setpts=(PTS-STARTPTS)/${s.speed},fps=${FPS},scale=${box.width}:${box.height}:force_original_aspect_ratio=increase,crop=${box.width}:${box.height}[scr]`;
  const base = `color=c=black:s=${W}x${H}:r=${FPS}:d=${d}`;
  if (!DRAFT && exists(people)) {
    usedPeople++;
    ff(['-f', 'lavfi', '-i', base, '-i', clip, '-i', people, '-filter_complex',
      `${screenChain};[2:v]trim=duration=${d},setpts=PTS-STARTPTS,fps=${FPS},scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},chromakey=0x00ff00:0.30:0.08[ppl];` +
      `[0:v][scr]overlay=${box.x}:${box.y}[bg];[bg][ppl]overlay=0:0,fade=t=in:d=${FADE},fade=t=out:st=${(d - FADE).toFixed(3)}:d=${FADE},format=yuv420p[v]`,
      '-map', '[v]', '-t', String(d), '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', out]);
  } else {
    const frame = path.join(BUILD, 'frames', `${shot.id}.png`);
    if (!exists(frame)) throw new Error(`Missing ${frame}: run tools/make-frames.mjs first`);
    ff(['-f', 'lavfi', '-i', base, '-i', clip, '-loop', '1', '-i', frame, '-filter_complex',
      `${screenChain};[0:v][scr]overlay=${box.x}:${box.y}[bg];[bg][2:v]overlay=0:0:shortest=1,fade=t=in:d=${FADE},fade=t=out:st=${(d - FADE).toFixed(3)}:d=${FADE},format=yuv420p[v]`,
      '-map', '[v]', '-t', String(d), '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', out]);
  }
  segments.push({ file: out, duration: d, am: shot.am, en: shot.en });
}
// End card
const endPng = path.join(BUILD, 'frames', 'end.png');
const endOut = path.join(SEG, 'end.mp4');
ff(['-loop', '1', '-i', endPng, '-vf', `fps=${FPS},scale=${W}:${H},fade=t=in:d=${FADE},format=yuv420p`, '-t', String(cfg.end.duration), '-c:v', 'libx264', '-crf', '18', endOut]);
segments.push({ file: endOut, duration: cfg.end.duration, am: null, en: null });

// Captions: VTT for players, ASS for burning in (libass shapes Ethiopic).
const ts = (t, sep) => {
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = (t % 60);
  const whole = Math.floor(sec), frac = Math.round((sec - whole) * (sep === '.' ? 1000 : 100));
  return sep === '.'
    ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(frac).padStart(3, '0')}`
    : `${h}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(frac).padStart(2, '0')}`;
};
let t = 0;
const cues = [];
for (const s of segments) {
  if (s.am) cues.push({ start: t + 0.2, end: t + s.duration - 0.15, am: s.am, en: s.en });
  t += s.duration;
}
const total = t;
for (const lang of ['am', 'en']) {
  fs.writeFileSync(path.join(kit, 'captions', `${lang}.vtt`),
    'WEBVTT\n\n' + cues.map((c, i) => `${i + 1}\n${ts(c.start, '.')} --> ${ts(c.end, '.')}\n${c[lang]}\n`).join('\n'));
}
const ass = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: AM,Noto Sans Ethiopic,52,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,1,0,0,0,100,100,0,0,3,14,0,2,70,70,175,1
Style: EN,Inter,38,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,3,12,0,2,70,70,100,1
Style: LABEL,Inter,24,&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,0,0,0,0,100,100,0,0,3,8,0,2,40,40,28,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${cues.map((c) => `Dialogue: 0,${ts(c.start, ',')},${ts(c.end, ',')},AM,,0,0,0,,${c.am}\nDialogue: 0,${ts(c.start, ',')},${ts(c.end, ',')},EN,,0,0,0,,${c.en}`).join('\n')}
Dialogue: 0,${ts(0, ',')},${ts(total - cfg.end.duration, ',')},LABEL,,0,0,0,,${usedPeople ? cfg.label : 'DRAFT · AI people shots not made yet · real Nodbusiness app'}
`;
const assFile = path.join(BUILD, 'captions.ass');
fs.writeFileSync(assFile, ass);

// Join, burn captions, add audio.
const list = path.join(BUILD, 'segments.txt');
fs.writeFileSync(list, segments.map((s) => `file '${s.file}'`).join('\n') + '\n');
const joined = path.join(BUILD, 'joined.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', joined]);
const voice = firstExisting(path.join(kit, 'audio', 'voiceover'), ['wav', 'mp3', 'm4a']);
const music = firstExisting(path.join(kit, 'audio', 'music'), ['mp3', 'm4a', 'wav']);
const final = path.join(BUILD, DRAFT || !usedPeople ? 'nodbusiness-promo-am-DRAFT.mp4' : 'nodbusiness-promo-am.mp4');
const fontsDir = path.join(kit, 'fonts');
const filterPath = (p) => p.replace(/[\\:]/g, (c) => (c === ':' ? '\\:' : '/')); // ffmpeg filter argument; Windows separators become /
const vf = `ass=${filterPath(assFile)}:fontsdir=${filterPath(fontsDir)}`;
const inputs = ['-i', joined];
let audio;
if (voice || music) {
  const parts = [];
  if (voice) { inputs.push('-i', voice); parts.push(`[${inputs.filter((x) => x === '-i').length - 1}:a]volume=1.0[vo]`); }
  if (music) { inputs.push('-stream_loop', '-1', '-i', music); parts.push(`[${inputs.filter((x) => x === '-i').length - 1}:a]volume=${voice ? 0.18 : 0.6}[mu]`); }
  const mix = voice && music ? '[vo][mu]amix=inputs=2:duration=longest[a]' : voice ? '[vo]anull[a]' : '[mu]anull[a]';
  audio = { filter: `${parts.join(';')};${mix}`, map: '[a]' };
} else {
  inputs.push('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo');
  audio = { filter: null, map: '1:a' };
}
const fc = [`[0:v]${vf}[v]`, audio.filter].filter(Boolean).join(';');
ff([...inputs, '-filter_complex', fc, '-map', '[v]', '-map', audio.map, '-t', total.toFixed(3),
  '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  '-c:a', 'aac', '-b:a', '128k', final]);
fs.rmSync(joined, { force: true });
const size = (fs.statSync(final).size / 1e6).toFixed(1);
console.log(`${path.relative(process.cwd(), final)} — ${total.toFixed(1)} s, ${W}×${H}, ${size} MB, people clips used: ${usedPeople}/${cfg.shots.length}`);
