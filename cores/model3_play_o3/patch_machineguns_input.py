#!/usr/bin/env python3
"""Reproduce the L.A. Machineguns input fix against the shipped Model 3 core."""
import argparse
import gzip
import hashlib
from pathlib import Path

ORIGINAL_SHA256 = "84916925493b64d1d3113b9d4e5781e263ed5dce497445c8fb15440bbe1d7ebe"
FIRST_DEFINED_FUNCTION = 532
READ_IOPORT = 1048
LAMACHIN_PORTS = 41244
ADD_INPUT_CODE = 1517

# The callback indices and string addresses refer to ORIGINAL_SHA256 only.
# The game's service screen and Supermodel both report ADC channels as
# P1 X, P2 X, P1 Y, P2 Y. Raw LIGHT ports use 10 bits. The cabinet's Y
# potentiometer counts down as the gun moves from top to bottom.
ADC_CALLBACKS = {
    37603: (446825, 446825, False),  # 0: LIGHT0_X
    37058: (444996, 446816, False),  # 1: LIGHT0_Y -> LIGHT1_X
    36570: (446816, 444996, True),   # 2: LIGHT1_X -> LIGHT0_Y
    36007: (444987, 444987, True),   # 3: LIGHT1_Y
}


def encode_uleb(value):
    result = bytearray()
    while value >= 128:
        result.append((value & 127) | 128)
        value >>= 7
    result.append(value)
    return bytes(result)


def read_uleb(data, cursor):
    value = 0
    shift = 0
    while True:
        byte = data[cursor]
        cursor += 1
        value |= (byte & 127) << shift
        if byte < 128:
            return value, cursor
        shift += 7


def replace_once(body, old, new):
    if body.count(old) != 1:
        raise ValueError(f"Unexpected callback body for {old.hex()}")
    return body.replace(old, new, 1)


def add_trigger_bindings(body):
    def input_code(code):
        # local.get 3; i32.const <input_code>; call <field_add_code>
        return b"\x20\x03\x41" + encode_uleb(code) + b"\x10" + encode_uleb(ADD_INPUT_CODE)

    player_one_z = input_code(0x1001001A)
    left_control = input_code(0x1001006E)
    lightgun_button = input_code(0x30010081)
    return replace_once(body, player_one_z, player_one_z + left_control + lightgun_button)


def patch_code_section(code):
    count, cursor = read_uleb(code, 0)
    result = bytearray(code[:cursor])
    patched = set()
    for index in range(FIRST_DEFINED_FUNCTION, FIRST_DEFINED_FUNCTION + count):
        size, start = read_uleb(code, cursor)
        cursor = start + size
        body = code[start:cursor]
        if index in ADC_CALLBACKS:
            old_port, new_port, invert = ADC_CALLBACKS[index]
            # i32.const <port>; i32.store offset=16
            store = b"\x36\x02\x10"
            body = replace_once(
                body, b"\x41" + encode_uleb(old_port) + store,
                b"\x41" + encode_uleb(new_port) + store,
            )
            # call <read_ioport>; local.set 2, with conversion inserted before the store.
            call_read = b"\x10" + encode_uleb(READ_IOPORT)
            store_value = b"\x21\x02"
            conversion = b"\x41\x02\x76"  # i32.const 2; i32.shr_u
            if invert:
                conversion += b"\x41\xff\x01\x73"  # i32.const 255; i32.xor
            body = replace_once(body, call_read + store_value, call_read + conversion + store_value)
            patched.add(index)
        if index == LAMACHIN_PORTS:
            body = add_trigger_bindings(body)
        result.extend(encode_uleb(len(body)))
        result.extend(body)
    if cursor != len(code) or patched != ADC_CALLBACKS.keys():
        raise ValueError("Unexpected WebAssembly code section")
    return result


def patch(wasm):
    if hashlib.sha256(wasm).hexdigest() != ORIGINAL_SHA256:
        raise ValueError("Input is not the expected model3_play_o3 core")
    result = bytearray(wasm[:8])
    cursor = 8
    while cursor < len(wasm):
        section = wasm[cursor]
        size, payload = read_uleb(wasm, cursor + 1)
        end = payload + size
        if section == 10:
            code = patch_code_section(wasm[payload:end])
            result.append(section)
            result.extend(encode_uleb(len(code)))
            result.extend(code)
        else:
            result.extend(wasm[cursor:end])
        cursor = end
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("original", type=Path, help="Original model3_play_o3.wasm.gz")
    parser.add_argument("output", type=Path, help="Output path for the corrected archive")
    args = parser.parse_args()
    args.output.write_bytes(gzip.compress(patch(gzip.decompress(args.original.read_bytes())), mtime=0))


if __name__ == "__main__":
    main()
