
export class EntryID {
    #dv;

    get rgbFlags () { return this.#dv.getUint32(0, true); }
    get uid () { return this.#dv.buffer.slice(this.#dv.byteOffset + 4, this.#dv.byteOffset + 20); }
    get nid () { return this.#dv.getUint32(20, true); }

    /**
     * @param {DataView} dv
     */
    constructor (dv) {
        this.#dv = dv;
    }
}