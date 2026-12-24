"""Rebuild the small companion face that fills Hangul missing from the interface font.

Usage: python3 scripts/build-survivor-font-extra.py /folder/with/NotoSansKR-{Regular,Bold,Black}.ttf
Requires fonttools[woff] (asset-authoring only). The three static weights share outlines, so they
are joined into one 400-900 weight axis that matches the main face at every weight.
Also rewrites scripts/survivor-font-hangul.txt, which the unit tests use to catch uncovered copy.
"""
import argparse
import tempfile
from pathlib import Path

from fontTools import subset
from fontTools.designspaceLib import DesignSpaceDocument
from fontTools.ttLib import TTFont
from fontTools.varLib import build

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('folder', type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
fonts = root / 'public/fonts'
hangul = lambda text: {c for c in text if '\uac00' <= c <= '\ud7a3'}
sources = [*sorted((root / 'src/survivor').glob('*.js')), root / 'index.html', root / 'survivor/index.html']
used = hangul(''.join(p.read_text(encoding='utf8') for p in sources))
main = {chr(c) for c in TTFont(fonts / 'ash-interface-variable.woff2').getBestCmap()}
missing = sorted(used - main)

with tempfile.TemporaryDirectory() as work:
    space = DesignSpaceDocument()
    space.addAxisDescriptor(name='Weight', tag='wght', minimum=400, default=400, maximum=900)
    for name, weight in (('Regular', 400), ('Bold', 700), ('Black', 900)):
        font = TTFont(args.folder / f'NotoSansKR-{name}.ttf', recalcTimestamp=False)
        options = subset.Options()
        options.layout_features = []
        options.hinting = False
        options.recalc_timestamp = False
        cut = subset.Subsetter(options=options)
        cut.populate(text=''.join(missing))
        cut.subset(font)
        for table in ('GSUB', 'GPOS', 'GDEF', 'BASE', 'STAT', 'vhea', 'vmtx', 'VORG'):
            if table in font:
                del font[table]
        path = Path(work) / f'{name}.ttf'
        font.save(path)
        space.addSourceDescriptor(path=str(path), location={'Weight': weight}, familyName='Ash Interface Extra', styleName=name)
    built, _, _ = build(space)
    built.flavor = 'woff2'
    target = fonts / 'ash-interface-extra.woff2'
    built.save(target)

covered = sorted(hangul(''.join(main)) | set(missing))
(root / 'scripts/survivor-font-hangul.txt').write_text(''.join(covered) + '\n', encoding='utf8')
assert used <= set(covered)
print(f'{target.name}: {target.stat().st_size:,} bytes for {"".join(missing)}; {len(covered)} Hangul covered in total')
