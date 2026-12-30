
export class NodeEntry {
    #dv;

    /** NID for this node */
    get nid() {
        return this.#dv.getBigUint64(0, true);
    }
    /** BID for data segment */
    get bidData() {
        return this.#dv.getBigUint64(8, true);
    }
    /** BID for subnode segment */
    get bidSub() {
        return this.#dv.getBigUint64(16, true);
    }
    /** NID for parent node */
    get nidParent() {
        return this.#dv.getUint32(24, true);
    }
    /** Padding */
    get dwPadding() {
        return this.#dv.getUint32(28, true);
    }

    /**
     * @param {DataView} dv
     */
    constructor(dv) {
        this.#dv = dv;
    }
}