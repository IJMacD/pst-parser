import { BREF } from "./BREF.js";

export class BTEntry {
    #dv;
    #format;

    get btkey () {
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(0, true))
            : this.#dv.getBigUint64(0, true);
    }
    get BREF () {
        const dv = new DataView(
            this.#dv.buffer,
            this.#dv.byteOffset + this.#format.identifierSize
        );
        return new BREF(dv, this.#format);
    }

    /**
     * @param {DataView} dv
     * @param {object} [format]
     */
    constructor (dv, format = { identifierSize: 8 }) {
        this.#dv = dv;
        this.#format = format;
    }
}