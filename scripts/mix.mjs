import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { duration } from '../src/film.js'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const info = {
  key: 'moon',
  music: '0.77-0.33*clip((t-32)/2,0,1)*clip((40.75-t)/1.5,0,1)',
  cues: [
    [0.03, 0, 5.84, -6, 0.84, 0.35],
    [5.4, 5.94, 11.66, -9, 0.77, 1],
    [9.25, 0, 5.8, -10, 1, 0.6],
    [14.42, 5.94, 11.55, -8, 1.24, 0.4, 'extrastereo=m=1.65'],
    [17.52, 12.05, 14.75, -11, 1.35, 0.23],
    [19.5, 6, 11.52, -10, 0.97, 0.39],
    [23.55, 0.3, 5.84, -8, 0.83, 0.27],
    [28.1, 15.2, 19.61, -10, 0.99, 0.21],
    [32.45, 11.96, 15, -1, 0.94, 0.25],
    [34.37, 15.17, 15.48, -19, 1.17, 0.05],
    [37.68, 20.18, 20.99, -5, 1.35, 0.21],
    [38.35, 20.1, 20.99, -8, 1, 0.13],
    [39.25, 20, 20.99, -6, 0.79, 0.14],
    [40.75, 20.02, 20.99, -4, 0.87, 0.13],
    [41.61, 21.12, 25.96, -6, 0.77, 0.57],
    [48.45, 11.97, 14.94, -4, 1.04, 0.16],
  ],
}
// Original music, location effects and (on Lunar Surgery) a dry intercom take.
// These local stems are optional. The playable mix ships with the film.
const tracks = [info.key, info.key + 'fx']
tracks.push('hushed')
// Close perspective foley, in seconds. Pitch changes also scale the tail.
const detail = tracks.length
tracks.push('orbit')
const near = [
  [7.28, 0.04, 3.76, -6, 0.76, 0.38, 'pan=stereo|c0=0.56*c0|c1=c1'],
  [14.72, 4.04, 9.83, -11, 0.82, 1.24, 'lowpass=f=1190'],
  [21.48, 0.1, 3.7, -7, 1.29, 0.49, 'pan=stereo|c0=c0|c1=0.44*c1'],
  [27.82, 4, 9.91, -12, 0.96, 1, 'lowpass=f=2000'],
  [39.58, 4.36, 9.88, -10, 0.7, 1.7, 'extrastereo=m=1.44'],
  [42.29, 11.43, 12.56, -10, 0.63, 0.41],
  [46.87, 12.7, 14.9, -7, 0.8, 0.28, 'lowpass=f=240'],
  [49.27, 11.52, 12.66, -6, 0.82, 0.53],
  [49.9, 12.74, 14.81, -6, 1, 0.39, 'lowpass=f=260'],
]
const inputs = tracks.flatMap((key) => ['-i', 'out/stems/' + key + '.wav'])
const filters = [],
  layers = []
function layer(index, filter) {
  const name = 's' + layers.length
  filters.push('[' + index + ':a]' + filter + '[' + name + ']')
  layers.push('[' + name + ']')
}
layer(
  0,
  "volume='" + info.music + "':eval=frame,afade=t=in:d=0.1,afade=t=out:st=" + (duration - 0.65) + ':d=0.63',
)
function spot(index, [at, from, to, db, rate = 1, fade = 0.19, fx = '']) {
  const n = (to - from) / rate
  const envelope = 'afade=t=in:d=' + Math.min(0.05, fade / 2) + ',afade=t=out:st=' + (n - fade) + ':d=' + fade
  layer(
    index,
    'atrim=start=' +
      from +
      ':end=' +
      to +
      ',asetpts=PTS-STARTPTS,asetrate=' +
      Math.round(48000 * rate) +
      ',aresample=48000,' +
      (fx ? fx + ',' : '') +
      'volume=' +
      db +
      'dB,' +
      envelope +
      ',adelay=' +
      Math.round(at * 1000) +
      ':all=1',
  )
}
for (const cue of info.cues) spot(1, cue)
for (const cue of near) spot(detail, cue)
layer(
  2,
  'highpass=f=410,lowpass=f=3580,acompressor=threshold=0.08:ratio=2.8:attack=5:release=60:makeup=1.5,aecho=0.94:0.9:51:0.14,pan=stereo|c0=c0|c1=c0,volume=14dB,adelay=34690:all=1',
)
filters.push(
  layers.join('') +
    'amix=inputs=' +
    layers.length +
    ':normalize=0:duration=first,highpass=f=22,volume=-0.1dB,alimiter=limit=0.8:attack=4:release=130:level=false:latency=true,atrim=duration=' +
    duration +
    '[mix]',
)
const out = process.argv[2] || 'public/audio/score.m4a'
if (existsSync(out)) throw Error('Output exists. Choose a new filename.')
const p = spawnSync(
  'ffmpeg',
  [
    '-nostdin',
    '-n',
    '-v',
    'error',
    ...inputs,
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[mix]',
    '-c:a',
    'aac',
    '-b:a',
    '288k',
    '-ar',
    '48000',
    '-movflags',
    '+faststart',
    out,
  ],
  { stdio: 'inherit' },
)
if (p.status !== 0) process.exit(1)
const probe = spawnSync(
  'ffprobe',
  ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', out],
  { encoding: 'utf8' },
)
if (probe.status !== 0 || !(Math.abs(Number(probe.stdout) - duration) < 1 / 240))
  throw Error('Mix length must match the picture')
