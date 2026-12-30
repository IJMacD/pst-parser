
export class Page {
    #dv;
    #fileOffset;

    get ptype () { return this.#dv.getUint8(496); }
    get ptypeRepeat () { return this.#dv.getUint8(497); }
    get wSig () { return this.#dv.getUint16(498, true); }
    get dwCRC () { return this.#dv.getUint32(500, true); }
    get bid () { return this.#dv.getBigUint64(504, true); }
    get fileOffset () { return this.#fileOffset; }

    /**
     * @param {DataView} dv
     * @param {number} [fileOffset] Absolute byte offset of this page in the PST file
     */
    constructor (dv, fileOffset) {
        this.#dv = dv;
        this.#fileOffset = typeof fileOffset === "number" ? fileOffset : dv.byteOffset;
    }

    /**
     * @param {number} byteOffset
     * @param {number} [byteLength]
     */
    getDataView (byteOffset, byteLength) {
        return new DataView(this.#dv.buffer, this.#dv.byteOffset + byteOffset, byteLength);
    }
}


