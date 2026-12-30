"""Export the original eight cues, without touching the web/native resources."""
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
import audio_tracks

def main():
    folder = Path(__file__).resolve().parents[1] / 'douyin-station' / 'audio'
    if not shutil.which(audio_tracks.FF):
        import imageio_ffmpeg
        audio_tracks.FF = imageio_ffmpeg.get_ffmpeg_exe()
    audio_tracks.RATE = 44100
    with TemporaryDirectory() as temp:
        out = Path(temp) / 'audio'
        audio_tracks.render(out)
        folder.mkdir(exist_ok=True)
        for cue in out.glob('*.mp3'):
            shutil.copyfile(cue, folder / cue.name)

if __name__ == '__main__':
    main()
