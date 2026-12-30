"""Bangla words in English letters, for links. Written as people here write them (rongtuli, boighor), not as linguists do."""

import re
import unicodedata

_VOWELS = dict(zip("অআইঈউঊঋএঐওঔ", ("o", "a", "i", "i", "u", "u", "ri", "e", "oi", "o", "ou"), strict=True))
_SIGNS = dict(zip("ািীুূৃেৈোৌ", ("a", "i", "i", "u", "u", "ri", "e", "oi", "o", "ou"), strict=True))
_CONSONANTS = dict(
    zip(
        "কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহ",
        "k kh g gh ng ch ch j jh n t th d dh n t th d dh n p f b bh m j r l sh sh s h".split(),
        strict=True,
    )
)
# With a dot below they are letters of their own. The three signs below are not signs that carry a vowel.
_CONSONANTS |= {"\u09dc": "r", "\u09dd": "rh", "\u09df": "y"}
_ENDS = {"ৎ": "t", "ং": "ng", "ঃ": "", "ঁ": ""}
_DIGITS = dict(zip("০১২৩৪৫৬৭৮৯", "0123456789", strict=True))
_JOIN = "\u09cd"
_DOTTED = {"\u09a1\u09bc": "\u09dc", "\u09a2\u09bc": "\u09dd", "\u09af\u09bc": "\u09df"}

#: A pair that ends a word keeps its o when its last letter is one of these (podmo), else it is a loan word (mart).
_KEEPS_O = "বমযরলন"
_ENGLISH_ENDS = {"টস", "ডস", "কস", "পস", "ফট", "সট"}


def _word(word: str) -> str:
    out: list[str] = []
    letters = list(word)
    explicit = False  # whether the sound before was a vowel that is written
    i = 0
    while i < len(letters):
        c = letters[i]
        if c not in _CONSONANTS:
            nasal = c == "ঁ" and i + 1 < len(letters) and letters[i + 1] in "কগচছজঝটঠডঢতথদধপফবস"  # chand, hans
            out.append("n" if nasal else _VOWELS.get(c) or _SIGNS.get(c) or _ENDS.get(c) or _DIGITS.get(c, ""))
            explicit = c in _VOWELS or c in _SIGNS or (explicit and c == "ঁ")
            i += 1
            continue
        joined = i > 0 and letters[i - 1] == _JOIN
        before = letters[i - 2] if joined and i > 1 else ""
        if c == "ষ" and before == "ক":
            sound = "h" if len(out) == 1 else "kh"
        elif c == "ব" and before and before in "সশষদতধজকহ":
            sound = "w"
        elif c == "ঞ" and before == "জ":
            out[-1], sound = "g", "y"
        elif c == "ঙ" and letters[i + 1 : i + 3] in (["্", "গ"], ["্", "ক"]):
            sound = "n"
        elif c == "য" and before:
            sound = "y"
        else:
            sound = _CONSONANTS[c]
        out.append(sound)
        after = letters[i + 1] if i + 1 < len(letters) else ""
        after_that = letters[i + 2] if i + 2 < len(letters) else ""
        if after in _SIGNS or after == _JOIN:
            explicit = False
            i += 1 if after in _SIGNS else 2
            continue
        # No vowel is written: is there an o to be heard?
        if not after:
            heard = joined and (c in _KEEPS_O or before == "ক")
        elif explicit and not joined and after in _CONSONANTS:
            # amra and dokandar, but pagol and anondo; and English words: foods, gift
            english = c + after in _ENGLISH_ENDS
            heard = after_that == _JOIN or (not after_that and not english)
        else:
            heard = True
        if heard:
            out.append("o")
        explicit = False
        i += 1
    return "".join(out)


def to_latin(text: str) -> str:
    """Bangla letters and digits become English ones, everything else stays."""
    text = unicodedata.normalize("NFC", text)
    for two, one in _DOTTED.items():
        text = text.replace(two, one)
    return re.sub(r"[\u0980-\u09ff]+", lambda m: _word(m[0]), text)
