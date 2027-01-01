import { Root } from "./Root.js";
import { formatForVersion } from "../nbr/NDBFormat.js";

export class Header {
    #dv;
    #format;

    get dwMagic () {
        return String.fromCodePoint(
            this.#dv.getUint8(0),
            this.#dv.getUint8(1),
            this.#dv.getUint8(2),
            this.#dv.getUint8(3)
        );
    }
    get dwCRCPartial () { return this.#dv.getUint32(4, true); }
    get wMagicClient () { return this.#dv.getUint16(8, true); }
    get wVer () { return this.#dv.getUint16(10, true); }
    get wVerClient () { return this.#dv.getUint16(12, true); }
    get bPlatformCreate () { return this.#dv.getUint8(14); }
    get bPlatformAccess () { return this.#dv.getUint8(15); }
    get dwReserved1 () { return this.#dv.getUint32(16, true); }
    get dwReserved2 () { return this.#dv.getUint32(20, true); }
    get bidUnused () {
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(24, true))
            : this.#dv.getBigUint64(24, true);
    }
    get bidNextP () {
        const offset = this.#format.identifierSize === 4 ? 28 : 32;
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(offset, true))
            : this.#dv.getBigUint64(offset, true);
    }
    get dwUnique () {
        return this.#dv.getUint32(
            this.#format.identifierSize === 4 ? 32 : 40,
            true
        );
    }
    get rgnid () {
        const out = [];
        for (let i = 0; i < 32; i++) {
            const offset = this.#format.identifierSize === 4 ? 36 : 44;
            out[i] = this.#dv.getUint32(offset + i * 4, true);
        }
        return out;
    }
    get qwUnused () { return this.#dv.getBigUint64(172, true); }
    get root () {
        const dv = new DataView(
            this.#dv.buffer,
            this.#dv.byteOffset + this.#format.rootOffset
        );
        return new Root(dv, this.#format);
    }
    get dwAlign () { return this.#dv.getUint32(252, true); }
    get rgbFM () {
        const offset = this.#dv.byteOffset;
        return new DataView(this.#dv.buffer, offset + 256, 128);
    }
    get rgbFP () {
        const offset = this.#dv.byteOffset;
        return new DataView(this.#dv.buffer, offset + 384, 128);
    }
    get bSentinel () { return this.#dv.getUint8(512); }
    get bCryptMethod () { return this.#dv.getUint8(513); }
    get rgbReserved () { return this.#dv.getUint16(514, true); }
    get bidNextB () {
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(516, true))
            : this.#dv.getBigUint64(516, true);
    }
    get dwCRCFull () { return this.#dv.getUint32(524, true); }
    get rgbReserved2 () { return this.#dv.getUint32(528, true) >> 8; }
    get bReserved () { return this.#dv.getUint8(531); }
    get rgbReserved3 () {
        const offset = this.#dv.byteOffset;
        return new DataView(this.#dv.buffer, offset + 532, 32);
    }

    /**
     * @param {DataView} dv
     */
    constructor (dv) {
        this.#dv = dv;
        this.#format = formatForVersion(dv.getUint16(10, true));
    }
}