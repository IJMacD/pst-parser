
import { UNICODE_FORMAT } from "./NDBFormat.js";

export class Page {
    #dv;
    #fileOffset;
    #format;

    get ptype () { return this.#dv.getUint8(this.#format.pageTypeOffset); }
    get ptypeRepeat () { return this.#dv.getUint8(this.#format.pageTypeOffset + 1); }
    get wSig () { return this.#dv.getUint16(this.#format.pageSignatureOffset, true); }
    get dwCRC () { return this.#dv.getUint32(this.#format.pageCrcOffset, true); }
    get bid () {
        const offset = this.#format.pageBidOffset;
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(offset, true))
            : this.#dv.getBigUint64(offset, true);
    }
    get fileOffset () { return this.#fileOffset; }
    get format () { return this.#format; }

    /**
     * @param {DataView} dv
     * @param {number} [fileOffset] Absolute byte offset of this page in the PST file
     * @param {object} [format]
     */
    constructor (dv, fileOffset, format = UNICODE_FORMAT) {
        this.#dv = dv;
        this.#fileOffset = typeof fileOffset === "number" ? fileOffset : dv.byteOffset;
        this.#format = format;
    }

    /**
     * @param {number} byteOffset
     * @param {number} [byteLength]
     */
    getDataView (byteOffset, byteLength) {
        return new DataView(this.#dv.buffer, this.#dv.byteOffset + byteOffset, byteLength);
    }
}


