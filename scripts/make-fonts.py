"""Makes assets/fonts, smaller copies of Fredoka and Nunito. Only needed to change the letters in them.

python3 scripts/make-fonts.py FOLDER   (needs fonttools 4.69.1, other versions can give slightly different files)

FOLDER holds the original fonts. Get them in an empty folder outside this repo with:
npm install @expo-google-fonts/fredoka@0.4.1 @expo-google-fonts/nunito@0.4.2
"""
import shutil
import sys
from pathlib import Path

from fontTools import subset

FONTS = ['fredoka/600SemiBold/Fredoka_600SemiBold', 'nunito/600SemiBold/Nunito_600SemiBold', 'nunito/800ExtraBold/Nunito_800ExtraBold']
LETTERS = [*range(0x20, 0x7F), *range(0xA0, 0x100), *map(ord, '–—‘’‚“”„•…')]
OUT = Path(__file__).parent.parent / 'assets' / 'fonts'


def main(folder):
    fonts = Path(folder) / 'node_modules' / '@expo-google-fonts'
    OUT.mkdir(parents=True, exist_ok=True)
    options = subset.Options(layout_features=['*'], name_IDs=['*'], notdef_outline=True)
    for path in FONTS:
        font = subset.load_font(fonts / f'{path}.ttf', options)
        smaller = subset.Subsetter(options)
        smaller.populate(unicodes=LETTERS)
        smaller.subset(font)
        subset.save_font(font, OUT / f'{Path(path).name}.ttf', options)
    for name in ['fredoka', 'nunito']:
        shutil.copyfile(fonts / name / 'LICENSE_FONT', OUT / f'{name.capitalize()}-OFL.txt')


main(sys.argv[1])
