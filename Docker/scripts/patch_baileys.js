// Baileys 7.0.0-rc.9 no confirma (ack) los stanzas <status>: WhatsApp corta el stream cada ~50 min y retiene
// los mensajes entrantes (WhiskeySockets/Baileys#2858). Se puede borrar al actualizar a Baileys >= 7.0.1.
const fs = require('fs');

const file = process.argv[2] || 'node_modules/baileys/lib/Socket/messages-recv.js';
let code = fs.readFileSync(file, 'utf8');

if (code.includes("'CB:status'")) {
  console.log('patch_baileys: ya aplicado o corregido en esta versión');
  process.exit(0);
}

const replace = (anchor, replacement) => {
  if (code.split(anchor).length !== 2) {
    throw new Error(`patch_baileys: no se encontró (una sola vez) "${anchor}" en ${file}`);
  }
  code = code.replace(anchor, () => replacement);
};

// En vivo
const live = "ws.on('CB:ack,class:message',";
replace(
  live,
  `ws.on('CB:status', async (node) => {
        await processNode('status', node, 'acking status', handleStatus);
    });
    ${live}`,
);

// Pendientes que llegan al reconectar (offline): sin esto se rechazan como tipo desconocido
const map = 'const nodeProcessorMap = new Map([';
replace(map, `${map}\n            ['status', (node) => handleStatus(node)],`);

const processor = 'const processNode = async (type, node, identifier, exec) => {';
replace(
  processor,
  `const handleStatus = async (node) => {
        try {
            await sendMessageAck(node);
        }
        catch (error) {
            onUnexpectedError(error, 'acking status');
        }
    };
    ${processor}`,
);

fs.writeFileSync(file, code);
console.log('patch_baileys: aplicado');
