import { BREF } from "./BREF.js";

export class BlockEntry {
    #dv;
    #format;

    get BREF() {
        return new BREF(this.#dv, this.#format);
    }
    /** Size of block in bytes */
    get cb() {
        return this.#dv.getUint16(this.#format.identifierSize * 2, true);
    }
    get cRef() {
        return this.#dv.getUint16(this.#format.identifierSize * 2 + 2, true);
    }
    get dwPadding() {
        if (this.#format.identifierSize === 4) return 0;
        return this.#dv.getUint32(this.#format.identifierSize * 2 + 4, true);
    }

    /**
     * @param {DataView} dv
     * @param {object} [format]
     */
    constructor(dv, format = { identifierSize: 8 }) {
        this.#dv = dv;
        this.#format = format;
    }
}