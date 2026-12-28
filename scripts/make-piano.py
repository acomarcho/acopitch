"""Makes assets/piano from recordings of a real piano. Only needed to change the sound.

python3 scripts/make-piano.py FOLDER   (needs numpy and ffmpeg)

FOLDER holds the files `<note>v10.flac` of the Salamander Grand Piano, such as C4v10 and D#3v10:
https://github.com/sfzinstruments/SalamanderGrandPiano (Alexander Holm, CC BY 3.0)

A piano gets duller while it rings, which can sound like the note is sinking. Here every overtone
fades at the same speed instead, and each note is tuned to its exact pitch.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 44100
SECONDS = 4.4  # the app plays up to 4 seconds, and up to 6% faster
FADE = 0.5
DECAY_DB = 4  # how much a note drops per second, before the fade at the end
MOST_BOOST_DB = 30
MOST_BOOST_HIGH_DB = 40  # the notes above F#5 die out sooner
LOUDEST = 0.38  # phones can crackle on anything much louder
NOTES = ['F#2', 'A2', 'C3', 'D#3', 'F#3', 'A3', 'C4', 'D#4', 'F#4', 'A4', 'C5', 'D#5', 'F#5', 'A5', 'C6']
LOWEST = 42  # MIDI number of F#2, the others follow in steps of 3
OUT = Path(__file__).parent.parent / 'assets' / 'piano'


def read(path):
    """The left microphone only: both together cancel each other out on some notes."""
    command = ['ffmpeg', '-v', 'error', '-i', path, '-af', 'pan=mono|c0=c0', '-ar', str(RATE), '-f', 'f32le', '-']
    sound = np.frombuffer(subprocess.run(command, capture_output=True, check=True).stdout, '<f4').astype(float)
    start = int(np.argmax(np.abs(sound) > 0.03 * np.abs(sound).max()))
    return sound[max(0, start - RATE // 200):][: int((SECONDS + 0.4) * RATE)]


def cents_off(sound, hz, second):
    """How far the sound is from its note at a moment, from how it repeats, like the app hears it."""
    size, period = 4096, RATE / hz
    start = int(second * RATE)
    lags = np.arange(int(period * 0.97) - 1, int(period * 1.03) + 3)
    half = sound[start : start + size]
    miss = np.array([((half - sound[start + lag : start + lag + size]) ** 2).sum() for lag in lags])
    best = int(np.clip(miss.argmin(), 1, len(lags) - 2))
    before, at, after = miss[best - 1 : best + 2]
    lag = lags[best] + (before - after) / (2 * (before - 2 * at + after))
    return 1200 * np.log2(period / lag)


def on_pitch(sound, hz):
    """Speeds the sound up or down by a hair wherever it is off, so it never drifts."""
    length = int(SECONDS * RATE)
    seconds = np.arange(0.05, SECONDS - 0.05, 0.05)
    total, fixed = np.zeros(len(seconds)), sound
    for _ in range(4):
        cents = np.array([cents_off(fixed, hz, second) for second in seconds])
        total += np.convolve(np.pad(cents, 1, mode='edge'), np.ones(3) / 3, 'valid')
        speed = 2 ** (-np.interp(np.arange(len(sound)) / RATE, seconds, total) / 1200)
        fixed = np.interp(np.cumsum(speed) - speed[0], np.arange(len(sound)), sound)
    return fixed[:length]


def soften_peaks(sound):
    """Turns the volume down for the few milliseconds where the hammer is too loud."""
    near = RATE // 100
    loudest = np.lib.stride_tricks.sliding_window_view(np.abs(np.pad(sound, near)), 2 * near + 1).max(1)
    gain = np.minimum(1, LOUDEST / np.maximum(loudest, 1e-9))
    window = np.hanning(near) / np.hanning(near).sum()
    return sound * np.convolve(np.pad(gain, near, mode='edge'), window, 'same')[near:-near]


def even_fade(sound, hz):
    """Gives every overtone the same smooth fade, starting right after the hammer."""
    most_boost = MOST_BOOST_DB if hz < 800 else MOST_BOOST_HIGH_DB
    size, hop = 4096, 512
    window = np.sqrt(np.hanning(size + 1)[:-1])
    padded = np.pad(sound, size)
    starts = range(0, len(padded) - size, hop)
    frames = np.array([np.fft.rfft(padded[s : s + size] * window) for s in starts])
    time = (np.arange(len(frames)) * hop - size / 2) / RATE
    overtone = np.round(np.fft.rfftfreq(size, 1 / RATE) / hz).astype(int)
    since = np.maximum(0, time - 0.15)
    begin = int(np.argmax(time >= 0.15))
    smooth = np.hanning(9) / np.hanning(9).sum()
    levels = {n: np.sqrt((np.abs(frames[:, overtone == n]) ** 2).sum(1)) for n in range(1, 13)}
    loudest = max(level[begin] for level in levels.values())
    for n, level in levels.items():
        if level[begin] < loudest * 10 ** (-40 / 20):
            continue
        wanted = level[begin] * 10 ** (-DECAY_DB * since / 20)
        gain = np.clip(wanted / np.maximum(level, 1e-9), 0.1, 10 ** (most_boost / 20))
        gain[time < 0.15] = 1
        gain = np.convolve(np.pad(gain, 4, mode='edge'), smooth, 'valid')
        frames[:, overtone == n] *= gain[:, None]
    out = np.zeros(len(padded))
    for s, frame in zip(starts, frames):
        out[s : s + size] += np.fft.irfft(frame) * window
    return out[size:-size] * hop * 2 / size


def main(folder):
    OUT.mkdir(parents=True, exist_ok=True)
    for i, note in enumerate(NOTES):
        midi = LOWEST + 3 * i
        hz = 440 * 2 ** ((midi - 69) / 12)
        sound = even_fade(read(Path(folder) / f'{note}v10.flac'), hz)
        sound = on_pitch(sound, hz)
        left = SECONDS - np.arange(len(sound)) / RATE
        sound *= np.sin(np.pi / 2 * np.clip(left / FADE, 0, 1)) ** 2
        body = sound[int(0.1 * RATE) : int(0.6 * RATE)]
        sound = soften_peaks(sound * 0.12 / np.sqrt((body**2).mean()))
        command = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '96k', OUT / f'{midi}.mp3']
        subprocess.run(command, input=sound.astype('<f4').tobytes(), check=True)


main(sys.argv[1])
