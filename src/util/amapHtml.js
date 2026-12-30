/**
 * @param {{
 *   allocationMap: DataView,
 *   ownerMap: Uint8Array,
 *   categories: { label: string, color: string }[],
 *   fileName: string,
 *   fileSize: number
 * }} options
 */
export function createAMapHtml ({ allocationMap, ownerMap, categories, fileName, fileSize }) {
    const allocationBase64 = Buffer.from(
        allocationMap.buffer,
        allocationMap.byteOffset,
        allocationMap.byteLength,
    ).toString("base64");
    const ownerBase64 = Buffer.from(ownerMap).toString("base64");
    const title = escapeHtml(fileName);

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AMap: ${title}</title>
<style>
body{font:14px system-ui,sans-serif;margin:24px;color:#222}
h1{font-size:20px;margin:0 0 8px}
.meta{color:#555;margin-bottom:16px}
.legend{display:flex;flex-wrap:wrap;gap:8px 16px;margin:12px 0}
.key{display:inline-flex;align-items:center;gap:6px}
.swatch{width:12px;height:12px;border:1px solid #888;display:inline-block}
.map{overflow:auto;border:1px solid #bbb;max-height:75vh}
canvas{display:block;image-rendering:pixelated;width:100%;height:auto}
#status{font:12px ui-monospace,monospace;margin-top:8px}
</style>
</head>
<body>
<h1>AMap allocation map</h1>
<div class="meta">${title} · ${fileSize.toLocaleString("en-US")} bytes · one cell per 64-byte allocation unit</div>
<div class="legend" id="legend"></div>
<div class="map"><canvas id="map"></canvas></div>
<div id="status">Hover over a cell to inspect its file offset and inferred owner.</div>
<script>
const allocationBytes = decodeBase64("${allocationBase64}");
const owners = decodeBase64("${ownerBase64}");
const categories = ${JSON.stringify(categories)};
const width = 1024;
const rowHeight = 4;
const height = Math.ceil(owners.length / width);
const canvas = document.getElementById("map");
canvas.width = width;
canvas.height = height;
canvas.style.height = (height * rowHeight) + "px";
const context = canvas.getContext("2d");
const image = context.createImageData(width, height);
const colors = categories.map(category => parseColor(category.color));
const allocated = [55,55,55,255];
const free = [238,238,238,255];
const unclassified = [100,100,100,255];
const shared = [255,0,180,255];

for (let i = 0; i < owners.length; i++) {
    const isAllocated = (allocationBytes[i >> 3] & (1 << (i & 7))) !== 0;
    const owner = owners[i];
    const color = !isAllocated ? free :
        owner === 255 ? shared :
        owner === 0 ? unclassified :
        colors[owner - 1] || allocated;
    image.data.set(color, i * 4);
}
context.putImageData(image, 0, 0);

const legend = document.getElementById("legend");
const entries = [
    {label:"Free", color:"rgb(238,238,238)"},
    {label:"Allocated, unclassified", color:"rgb(100,100,100)"},
    ...categories,
    {label:"Multiple owner types", color:"rgb(255,0,180)"},
];
for (const entry of entries) {
    const item = document.createElement("span");
    item.className = "key";
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.backgroundColor = entry.color;
    item.append(swatch, document.createTextNode(entry.label));
    legend.append(item);
}

canvas.addEventListener("mousemove", event => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) * width / rect.width);
    const y = Math.floor((event.clientY - rect.top) * height / rect.height);
    const index = y * width + x;
    if (index >= owners.length) return;
    const owner = owners[index];
    const isAllocated = (allocationBytes[index >> 3] & (1 << (index & 7))) !== 0;
    const label = !isAllocated ? "Free" :
        owner === 255 ? "Multiple owner types" :
        owner === 0 ? "Allocated, unclassified" :
        categories[owner - 1]?.label || "Allocated";
    document.getElementById("status").textContent =
        "Offset 0x" + (index * 64).toString(16).toUpperCase().padStart(8, "0") +
        " · " + label;
});

function decodeBase64(value) {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

function parseColor(value) {
    const match = value.match(/hsl\\((\\d+), (\\d+)%, (\\d+)%\\)/);
    if (!match) return allocated;
    const hue = Number(match[1]) / 60;
    const saturation = Number(match[2]) / 100;
    const lightness = Number(match[3]) / 100;
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
    const x = chroma * (1 - Math.abs(hue % 2 - 1));
    const [r, g, b] = hue < 1 ? [chroma,x,0] : hue < 2 ? [x,chroma,0] :
        hue < 3 ? [0,chroma,x] : hue < 4 ? [0,x,chroma] :
        hue < 5 ? [x,0,chroma] : [chroma,0,x];
    const m = lightness - chroma / 2;
    return [r,g,b].map(channel => Math.round((channel + m) * 255)).concat(255);
}
</script>
</body>
</html>
`;
}

/**
 * @param {string} value
 */
function escapeHtml (value) {
    return value.replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;",
    })[character]);
}
