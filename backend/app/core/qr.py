"""One small QR code: version 6 (41 × 41), the lowest error correction, up to 134 bytes. Enough for the address that an
authenticator app scans, and no reason for a package."""

SIZE = 41
MOST_BYTES = 134
_DATA, _BLOCKS, _CHECKS = 136, 2, 18

_EXP, _LOG = [0] * 512, [0] * 256
_x = 1
for _i in range(255):
    _EXP[_i] = _EXP[_i + 255] = _x
    _LOG[_x] = _i
    _x = (_x << 1) ^ (0x11D if _x & 0x80 else 0)


def _checks(block: list[int]) -> list[int]:
    """Reed-Solomon: what lets a phone read a code with a scratch."""
    poly = [1]
    for i in range(_CHECKS):
        poly = [a ^ b for a, b in zip([*poly, 0], [0, *(_EXP[_LOG[p] + i] if p else 0 for p in poly)], strict=True)]
    rest = [*block, *[0] * _CHECKS]
    for i in range(len(block)):
        if factor := rest[i]:
            for j, p in enumerate(poly):
                rest[i + j] ^= _EXP[_LOG[p] + _LOG[factor]] if p else 0
    return rest[len(block) :]


def _codewords(data: bytes) -> list[int]:
    bits = f"0100{len(data):08b}" + "".join(f"{byte:08b}" for byte in data)
    bits += "0" * min(4, _DATA * 8 - len(bits))
    bits += "0" * (-len(bits) % 8)
    words = [int(bits[i : i + 8], 2) for i in range(0, len(bits), 8)]
    words += [(0xEC, 0x11)[i % 2] for i in range(_DATA - len(words))]
    size = _DATA // _BLOCKS
    blocks = [words[i * size : (i + 1) * size] for i in range(_BLOCKS)]
    checks = [_checks(block) for block in blocks]
    return [w for column in zip(*blocks, strict=True) for w in column] + [w for column in zip(*checks, strict=True) for w in column]


def matrix(text: str) -> list[list[bool]]:
    data = text.encode()
    if len(data) > MOST_BYTES:
        raise ValueError("too long for this code")
    grid: list[list[bool | None]] = [[None] * SIZE for _ in range(SIZE)]

    def square(row: int, column: int, radius: int, dark: set[int]) -> None:
        for r in range(-radius, radius + 1):
            for c in range(-radius, radius + 1):
                if 0 <= row + r < SIZE and 0 <= column + c < SIZE:
                    grid[row + r][column + c] = max(abs(r), abs(c)) in dark

    for row, column in ((3, 3), (3, SIZE - 4), (SIZE - 4, 3)):
        square(row, column, 4, {0, 1, 3})
    square(SIZE - 7, SIZE - 7, 2, {0, 2})
    for i in range(8, SIZE - 8):
        grid[6][i] = grid[i][6] = i % 2 == 0
    # Lowest correction, mask 0: always the same fifteen bits, written twice.
    form = [bit == "1" for bit in "111011111000100"]
    around = [*((8, c) for c in (0, 1, 2, 3, 4, 5, 7, 8)), *((r, 8) for r in (7, 5, 4, 3, 2, 1, 0))]
    apart = [*((r, 8) for r in range(SIZE - 1, SIZE - 8, -1)), *((8, c) for c in range(SIZE - 8, SIZE))]
    for places in (around, apart):
        for (row, column), bit in zip(places, form, strict=True):
            grid[row][column] = bit
    grid[SIZE - 8][8] = True

    bits = iter("".join(f"{word:08b}" for word in _codewords(data)))
    column, up = SIZE - 1, True
    while column > 0:
        if column == 6:
            column -= 1
        for row in range(SIZE - 1, -1, -1) if up else range(SIZE):
            for c in (column, column - 1):
                if grid[row][c] is None:
                    grid[row][c] = (next(bits, "0") == "1") ^ ((row + c) % 2 == 0)
        column, up = column - 2, not up
    return [[bool(cell) for cell in row] for row in grid]
