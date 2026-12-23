"""Prepare the approved llama.cpp CPU archive in this application folder, offline."""
import hashlib, os, sys, tempfile, zipfile, shutil
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
PIN="6ddc1b22f4d41c191097cb1474e6ccc64d76f006c2b178cb04c61e64cddc103f"
ZIP="llama-b13368-bin-win-cpu-x64.zip"
def prepare():
    if sys.version_info<(3,12):raise RuntimeError('Use Python 3.12 or newer.')
    if os.environ.get('SPARK_BIN'):
        if not Path(os.environ['SPARK_BIN']).is_file():raise RuntimeError('Check SPARK_BIN')
        print('Using SPARK_BIN supplied by the operator.')
        return
    folder=ROOT/'runtime'
    archive=next((p for p in [ROOT/ZIP,Path.home()/'Downloads'/ZIP] if p.is_file()),None)
    if not archive:raise RuntimeError('Place '+ZIP+' in Downloads or beside Chuan-bi.cmd. See README.md.')
    with archive.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=PIN:raise RuntimeError('Unexpected runtime SHA-256')
        f.seek(0)
        with zipfile.ZipFile(f) as z:
            entries=[p for p in z.namelist() if '/' not in p and '\\' not in p and (p.endswith('.dll') or p=='llama-completion.exe' or p.startswith('LICENSE'))]
            if folder.exists():
                for name in entries:
                    file=folder/name
                    if file.is_symlink() or not file.is_file() or file.read_bytes()!=z.read(name):
                        raise RuntimeError('Runtime differs from the verified archive. Use a fresh directory.')
                print('Existing CPU runtime verified.')
                return
            with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
                stage=Path(tmp)/'runtime'
                stage.mkdir()
                for name in entries:
                    with z.open(name) as src,(stage/name).open('xb') as dst: shutil.copyfileobj(src,dst)
                stage.rename(folder)
    print('Installed verified CPU runtime locally.')
if __name__=='__main__':
    try:prepare()
    except Exception as exc:sys.exit(str(exc))
