"""Records the texts of the Prado with the Kokoro voice model, on this computer.

Usage: python scripts/prado/record_audio.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> [--only ID ...]
Needs: kokoro-onnx, soundfile and ffmpeg. They are not dependencies of the app.

It writes public/museums/prado/audio/*.mp3 and data/prado/audio.json. A text that did not change
is not recorded again: each recording is kept in <folder>/cache under the hash of what it says.
"""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

VOICE, SPEED, BITRATE = "af_heart", 0.95, "48k"
ROOT = Path(__file__).resolve().parents[2]
DATA, AUDIO = ROOT / "data/prado", ROOT / "public/museums/prado/audio"

# English phonemes for names that the English rules read wrong.
NAMES = {
    "Alcázar": "ælkˈɑːzɑːɹ", "Aceca": "ɑːsˈɛkə", "Aranjuez": "ˌɑːɹɑːnhwˈɛz", "Ávalos": "ˈɑːvəloʊs", "Avalos": "ˈɑːvəloʊs",
    "Ávila": "ˈɑːvilə", "Baltasar": "bˌɑːltəsˈɑːɹ", "Baroja": "bɑːɹˈoʊhɑː", "Battista": "bətˈiːstə", "Bautista": "baʊtˈiːstə",
    "Benicarló": "bˌɛnikɑːɹlˈoʊ", "Bermejo": "bɛɹmˈɛhoʊ", "Bernat": "bɛɹnˈɑːt", "Bordeaux": "bɔːɹdˈoʊ",
    "Bruegel": "bɹˈɔɪɡəl", "Brueghel": "bɹˈɔɪɡəl", "Buen": "bwˈɛn", "Cambó": "kɑːmbˈoʊ", "Caravaggio": "kˌæɹəvˈɑːdʒioʊ",
    "Coello": "koʊˈɛjoʊ", "Concepción": "koʊnsˌɛpsiˈoʊn", "Constantine": "kˈɑːnstəntiːn", "Domenichino": "doʊmˌɛnɪkˈiːnoʊ",
    "Dürer": "dˈʊɹɚ", "Esteban": "ɛstˈɛbɑːn", "Estanque": "ɛstˈɑːŋkeɪ", "Este": "ˈɛsteɪ", "Farnese": "fɑːɹnˈeɪzeɪ",
    "Fernández": "fɛɹnˈɑːndɛz", "Fiesole": "fiˈeɪzoʊleɪ", "Flores": "flˈɔːɹɛs", "Fontainebleau": "fˈɑːntənbloʊ",
    "Francesc": "fɹɑːnsˈɛsk", "Fuenterrabía": "fwˌɛnteɪɹɑːbˈiːə", "Gisbert": "hiːsbˈɛɹt", "Giorgio": "dʒˈɔːɹdʒoʊ",
    "Godoy": "ɡoʊdˈɔɪ", "Golfín": "ɡoʊlfˈiːn", "Granja": "ɡɹˈɑːnhɑː", "Haro": "ˈɑːɹoʊ", "Hippomenes": "hɪpˈɑːməniːz",
    "Holofernes": "hˌɑːləfˈɜːniːz", "Ildefonso": "ˌiːldeɪfˈɑːnsoʊ", "Infante": "ɪnfˈɑːnteɪ", "Irún": "iːɹˈuːn",
    "Javier": "hˌɑːviˈɛɹ", "Jerónimos": "hɛɹˈoʊniːmoʊs", "Joaquín": "hwɑːkˈiːn", "Jusepe": "huːsˈɛpeɪ", "Lemos": "lˈeɪmoʊs",
    "Leone": "leɪˈoʊneɪ", "Leoni": "leɪˈoʊni", "Lerma": "lˈɛɹmə", "Leuven": "lˈɜːvən", "Lorrain": "lɔːɹˈæn",
    "Los": "lˌoʊs", "Luis": "luːˈiːs", "Luisa": "luːˈiːsə", "Lázaro": "lˈɑːzəɹoʊ", "Maja": "mˈɑːhɑː", "Majas": "mˈɑːhɑːs",
    "Maliciosa": "mɑːlˌiːsiˈoʊsə", "Manet": "mænˈeɪ", "Mantegna": "mæntˈeɪnjə", "Margarita": "mˌɑːɹɡəɹˈiːtə",
    "Martín": "mɑːɹtˈiːn", "Martínez": "mɑːɹtˈiːnɛz", "Marías": "mɑːɹˈiːəs", "Maíno": "mɑːˈiːnoʊ", "Medici": "mˈɛdɪtʃi",
    "Meninas": "mɛnˈiːnəz", "meninas": "mɛnˈiːnəz", "Messina": "mɛsˈiːnə", "Montañés": "mˌoʊntɑːnjˈɛs", "Murat": "mjʊɹˈɑː",
    "Murillo": "mʊɹˈiːjoʊ", "Málaga": "mˈɑːləɡə", "Nicolasito": "nˌiːkoʊlɑːsˈiːtoʊ", "Nieto": "njˈɛtoʊ",
    "Olivares": "ˌoʊlɪvˈɑːɹɛs", "Oriente": "ˌɔːɹiˈɛnteɪ", "Ostia": "ˈɑːstiə", "Pacheco": "pɑːtʃˈɛkoʊ",
    "Parada": "pɑːɹˈɑːdə", "Patinir": "pˌætɪnˈɪɹ", "Peeters": "pˈeɪtɚz", "Peregrina": "pˌɛɹəɡɹˈiːnə",
    "Pertusato": "pˌɛɹtuːsˈɑːtoʊ", "Pieter": "pˈiːtɚ", "Pietro": "piˈɛtɹoʊ", "Pollux": "pˈɑːləks", "Poussin": "puːsˈæn",
    "Praxiteles": "pɹæksˈɪtəliːz", "Pylades": "pˈɪlədiːz", "Reni": "ɹˈeɪni", "Retiro": "ɹɛtˈiːɹoʊ", "Ribera": "ɹɪbˈɛɹə",
    "Rosales": "ɹoʊsˈɑːlɛs", "Saura": "sˈaʊɹə", "Silos": "sˈiːloʊs", "Sorolla": "sɔːɹˈoʊjə", "Sánchez": "sˈɑːntʃɛz",
    "Teniers": "tənˈɪɹz", "Tiepolo": "tiˈɛpəloʊ", "Toledo": "toʊlˈeɪdoʊ", "Tomás": "toʊmˈɑːs", "Torre": "tˈɔːɹeɪ",
    "Torrijos": "toʊɹˈiːhoʊs", "Triana": "tɹiˈɑːnə", "Tudó": "tuːdˈoʊ", "Velázquez": "vɛlˈɑːskɛz",
    "Veronese": "vˌɛɹoʊnˈeɪzeɪ", "Vicente": "viːsˈɛnteɪ", "Vinci": "vˈɪntʃi", "Violante": "viːoʊlˈɑːnteɪ",
    "Weyden": "vˈaɪdən", "Yuste": "jˈuːsteɪ", "Zurbarán": "zˌʊɹbɑːɹˈɑːn",
}
NAME = re.compile(r"\b(" + "|".join(sorted(NAMES, key=len, reverse=True)) + r")\b")
DECADES = {"20s": "twenties", "30s": "thirties", "40s": "forties", "50s": "fifties", "60s": "sixties",
           "70s": "seventies", "80s": "eighties", "90s": "nineties"}
ORDINALS = {"II": "the Second", "III": "the Third", "IV": "the Fourth", "V": "the Fifth", "VII": "the Seventh"}


def say_year(match: re.Match) -> str:
    century, rest = divmod(int(match[0]), 100)
    if century == 20 and rest < 10:
        return f"two thousand {rest or ''}".strip()
    if rest == 0:
        return f"{century} hundred"
    return f"{century} {'oh ' if rest < 10 else ''}{rest}"


def spoken(text: str) -> str:
    text = re.sub(r"(?<=[a-z] )(VII|IV|V|III|II)\b", lambda m: ORDINALS[m[0]], text)
    text = re.sub(r"\b(1\d|20)([2-9]0s)\b", lambda m: f"{m[1]} {DECADES[m[2]]}", text)
    return re.sub(r"(?<![\d,.])(1[0-9]|20)\d\d(?![\d]|,\d)", say_year, text)


def texts() -> list[dict]:
    read = lambda name: json.loads((DATA / f"{name}.json").read_text("utf8"))
    artists = {artist["id"]: artist["name"] for artist in read("artists")}
    clips = []
    for room in read("rooms"):
        if room["kind"] != "gallery":
            continue
        door = f"Room {room['number']}" if re.search(r"\d", room["number"]) else ""
        name = ", ".join(part for part in (door, room["title"]) if part)
        clips.append(clip("room", room["id"], "general", f"{name}. {room['intro']}"))
    for work in read("artworks"):
        artist = re.sub(r"^Unknown", "an unknown", artists[work["artistId"]])
        told = {"general": work["description"], **{key: story["text"] for key, story in work["stories"].items()}}
        for interest, text in told.items():
            clips.append(clip("artwork", work["id"], interest, f"{work['title']}, by {artist}. {text}"))
    return clips


def clip(owner_type: str, owner_id: str, interest: str, text: str) -> dict:
    name = f"room-{owner_id}" if owner_type == "room" else f"{owner_id}-{interest}"
    return {"ownerType": owner_type, "ownerId": owner_id, "interest": interest, "file": f"{name}.mp3", "text": spoken(text)}


def load_voice(models: str) -> None:
    global voice
    import onnxruntime
    from kokoro_onnx import Kokoro

    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = 3
    session = onnxruntime.InferenceSession(f"{models}/kokoro-v1.0.onnx", options, providers=["CPUExecutionProvider"])
    voice = Kokoro.from_session(session, f"{models}/voices-v1.0.bin")


def phonemes(text: str) -> str:
    parts = NAME.split(text)
    said = [NAMES[part] if index % 2 else voice.tokenizer.phonemize(part, "en-us") if re.search(r"\w", part) else part.strip()
            for index, part in enumerate(parts)]
    joined = " ".join(part for part in said if part)
    return re.sub(r"\s+([.,;:!?])", r"\1", joined)


def record(job: tuple[dict, str]) -> float:
    """Leaves the recording in the cache and returns its length in seconds."""
    import soundfile

    item, cache = job
    target = Path(cache) / f"{key(item)}.mp3"
    length = target.with_suffix(".txt")
    if target.exists() and length.exists():
        return float(length.read_text())
    samples, rate = voice.create(phonemes(item["text"]), voice=VOICE, speed=SPEED, is_phonemes=True)
    with tempfile.TemporaryDirectory() as folder:
        wav = f"{folder}/clip.wav"
        soundfile.write(wav, samples, rate)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-b:a", BITRATE, str(target)], check=True)
    length.write_text(str(round(len(samples) / rate, 1)))
    return round(len(samples) / rate, 1)


def key(item: dict) -> str:
    names = "".join(NAMES[name] for name in NAME.findall(item["text"]))
    return hashlib.sha256(f"{VOICE}|{SPEED}|{BITRATE}|{item['text']}|{names}".encode()).hexdigest()[:24]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("models")
    parser.add_argument("--only", nargs="*", help="record these ids in the cache, without touching the museum")
    options = parser.parse_args()
    cache = Path(options.models) / "cache"
    cache.mkdir(exist_ok=True)
    clips = [item for item in texts() if not options.only or item["ownerId"] in options.only]
    with ProcessPoolExecutor(4, initializer=load_voice, initargs=(options.models,)) as pool:
        for item, seconds in zip(clips, pool.map(record, [(item, str(cache)) for item in clips])):
            item["seconds"] = seconds
            pace = len(item["text"].split()) / seconds
            if not 1.7 < pace < 3.6:
                print(f"CHECK {item['file']}: {pace:.1f} words per second")
    if options.only:
        print("\n".join(f"{cache / key(item)}.mp3  {item['file']}" for item in clips))
        return
    AUDIO.mkdir(parents=True, exist_ok=True)
    wanted = {item["file"] for item in clips}
    for old in AUDIO.glob("*.mp3"):
        if old.name not in wanted:
            old.unlink()
    for item in clips:
        shutil.copyfile(cache / f"{key(item)}.mp3", AUDIO / item["file"])
    rows = [{name: item[name] for name in ("ownerType", "ownerId", "interest", "file", "seconds")} for item in clips]
    (DATA / "audio.json").write_text(json.dumps(rows, indent=2) + "\n", "utf8", newline="\n")
    size = sum((AUDIO / name).stat().st_size for name in wanted) / 1e6
    print(f"{len(rows)} recordings, {sum(row['seconds'] for row in rows) / 60:.0f} minutes, {size:.0f} MB")


if __name__ == "__main__":
    main()
