import { BREF } from "../nbr/BREF.js";

export class Root {
    #dv;
    #format;

    get dwReserved () { return this.#dv.getUint32(0, true); }
    #getIdentifier(offset) {
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(offset, true))
            : this.#dv.getBigUint64(offset, true);
    }

    get ibFileEof () { return this.#getIdentifier(4); }
    get ibAMapLast () { return this.#getIdentifier(4 + this.#format.identifierSize); }
    get cbAMapFree () { return this.#getIdentifier(4 + this.#format.identifierSize * 2); }
    get cbPMapFree () { return this.#getIdentifier(4 + this.#format.identifierSize * 3); }
    get BREFNBT () {
        const offset = 4 + this.#format.identifierSize * 4;
        return new BREF(
            new DataView(this.#dv.buffer, this.#dv.byteOffset + offset),
            this.#format
        );
    }
    get BREFBBT () {
        const offset = 4 + this.#format.identifierSize * 4 + this.#format.identifierSize * 2;
        return new BREF(
            new DataView(this.#dv.buffer, this.#dv.byteOffset + offset),
            this.#format
        );
    }
    get fAMapValid () { return this.#dv.getUint8(4 + this.#format.identifierSize * 8); }
    get bReserved () { return this.#dv.getUint8(5 + this.#format.identifierSize * 8); }
    get wReserved () { return this.#dv.getUint16(6 + this.#format.identifierSize * 8, true); }

    /**
     * @param {DataView} dv
     * @param {object} format
     */
    constructor (dv, format) {
        this.#dv = dv;
        this.#format = format;
    }
}
