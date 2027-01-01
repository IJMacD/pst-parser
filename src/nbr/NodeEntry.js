
export class NodeEntry {
    #dv;
    #format;

    /** NID for this node */
    get nid() {
        return this.#getIdentifier(0);
    }
    /** BID for data segment */
    get bidData() {
        return this.#getIdentifier(this.#format.identifierSize);
    }
    /** BID for subnode segment */
    get bidSub() {
        return this.#getIdentifier(this.#format.identifierSize * 2);
    }
    /** NID for parent node */
    get nidParent() {
        return this.#dv.getUint32(this.#format.identifierSize * 3, true);
    }
    /** Padding */
    get dwPadding() {
        return this.#format.identifierSize === 4
            ? 0
            : this.#dv.getUint32(this.#format.identifierSize * 3 + 4, true);
    }

    #getIdentifier(offset) {
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(offset, true))
            : this.#dv.getBigUint64(offset, true);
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