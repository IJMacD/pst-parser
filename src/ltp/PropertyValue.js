import { stringFromBuffer } from "../util/stringFromBuffer.js";

/**
 * @param {DataView} data
 */
export function decodeStringValue (data, mode = "utf-16le") {
    const { buffer, byteOffset, byteLength } = data;
    return stringFromBuffer(buffer, byteOffset, byteLength, mode);
}

/**
 * @param {DataView} data
 */
export function decodeMultipleStringValue (data) {
    const { buffer, byteOffset, byteLength } = data;
    const count = data.getUint32(0, true);
    const out = [];
    for (let i = 0; i < count; i++) {
        const start = data.getUint32((i + 1) * 4, true);
        const end = Math.min(data.getUint32((i + 2) * 4, true), byteLength);
        out.push(stringFromBuffer(buffer, byteOffset + start, end - start));
    }
    return out;
}
