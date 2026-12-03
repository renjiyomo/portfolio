"""Render the room's original Evening Light score, using only oscillators."""

from array import array
from math import exp, sin, sqrt, tau
from pathlib import Path
import subprocess
import tempfile
import wave


RATE = 44100
BEAT = .72
CHORDS = (
    (45, 57, 60, 64, 71), (43, 55, 59, 62, 69),
    (41, 53, 57, 60, 64), (40, 52, 56, 59, 64),
    (45, 57, 60, 64, 67), (38, 50, 53, 57, 64),
    (41, 53, 57, 60, 67), (43, 55, 59, 62, 67),
)
MELODY = (
    ((.50, 76), (1.75, 71), (3.0, 74)),
    ((.75, 72), (2.50, 69)),
    ((.25, 67), (1.5, 72), (2.75, 76)),
    ((0, 71), (2.25, 68), (3.25, 71)),
    ((.50, 72), (1.75, 76), (3.25, 79)),
    ((.75, 77), (2.50, 76)),
    ((.50, 72), (2.25, 69), (3.25, 74)),
    ((.50, 71), (2.75, 67)),
)


def render(output):
    length = round(16 * 4 * BEAT * RATE)
    left = array("f", [0]) * length
    right = array("f", [0]) * length

    def note(beat, key, gain, pan, decay):
        start = round(beat * BEAT * RATE)
        angular = tau * 440 * 2 ** ((key - 69) / 12)
        duration = decay * 5
        left_gain = gain * sqrt((1 - pan) / 2)
        right_gain = gain * sqrt((1 + pan) / 2)
        for i in range(round(duration * RATE)):
            t = i / RATE
            age = angular * t
            envelope = (1 - exp(-t * 115)) * exp(-t / decay)
            envelope *= min(1, (duration - t) * 8)
            tone = sin(age) + .18 * sin(age * 2.003) * exp(-t * 4)
            tone += .09 * sin(age * 3.995) * exp(-t * 7)
            sample = envelope * tone
            index = (start + i) % length
            left[index] += left_gain * sample
            right[index] += right_gain * sample

    for bar in range(16):
        beat = bar * 4
        chord = CHORDS[bar % len(CHORDS)]
        note(beat, chord[0], .14, -.12, 1.10)
        for i, pitch in enumerate(chord[1:]):
            note(beat + .20 + .57 * i, pitch, .073, -.45 + i * .24, .76)
        for offset, pitch in MELODY[bar % len(MELODY)]:
            note(beat + offset, pitch, .101 if bar < 8 else .125, .28, .61)
            if bar >= 8:
                note(beat + offset + .38, pitch, .019, -.48, .56)

    first_echo = round(.17 * RATE)
    second_echo = round(.29 * RATE)
    pcm = array("h")
    for i in range(length):
        lo = left[i] + .14 * right[i - first_echo] + .071 * left[i - second_echo]
        hi = right[i] + .13 * left[i - first_echo] + .077 * right[i - second_echo]
        pcm.extend((round(lo * 30000), round(hi * 30000)))

    with tempfile.TemporaryDirectory() as work:
        source = Path(work) / "evening-light.wav"
        with wave.open(str(source), "wb") as audio:
            audio.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
            audio.writeframes(pcm.tobytes())
        subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
             "-af", "volume=5dB", "-c:a", "libmp3lame", "-b:a", "96k",
             "-metadata", "title=Evening Light", str(output)],
            check=True,
        )


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[2]
    render(root / "public/assets/room/audio/evening-light.mp3")
