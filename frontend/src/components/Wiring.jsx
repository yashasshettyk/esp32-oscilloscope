import "./Wiring.css";

// Wire colours follow the usual bench convention so the diagrams read the
// same way a real breadboard does: red = power, grey = ground, and a
// distinct colour per signal.
const WIRE = {
  pwr: "#e05c48",
  gnd: "#9aa2ac",
  sda: "#39c9f0",
  scl: "#d6a24c",
  sig: "#63e6d2",
  spi1: "#c77dff",
  spi2: "#7ee787",
  spi3: "#ffa657",
};

const PCB = "#1f242a";
const PCB_EDGE = "#39414a";
const PAD = "#c8a44e";
const SILK = "#c6cdd5";

/* A pin pad plus its silkscreen label. `side` says which way the label sits. */
function Pin({ x, y, label, side = "right", highlight }) {
  const labelX = side === "right" ? x + 15 : x - 15;
  return (
    <g>
      <rect x={x - 5} y={y - 5} width="10" height="10" rx="1.5" fill={PAD} />
      <circle cx={x} cy={y} r="2.4" fill={PCB} />
      <text
        x={labelX}
        y={y + 3.5}
        fontFamily="IBM Plex Mono, monospace"
        fontSize="10"
        fill={highlight || SILK}
        textAnchor={side === "right" ? "start" : "end"}
      >
        {label}
      </text>
    </g>
  );
}

/* Smooth S-curve between two pads, the way a jumper wire actually drapes. */
function Wire({ from, to, color, dashed }) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mid = (x1 + x2) / 2;
  const d = `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`;
  return (
    <g>
      <path d={d} stroke="rgba(0,0,0,.45)" strokeWidth="4.5" fill="none" transform="translate(0,1.5)" />
      <path
        d={d}
        stroke={color}
        strokeWidth="2.6"
        fill="none"
        strokeLinecap="round"
        strokeDasharray={dashed ? "6 4" : undefined}
      />
    </g>
  );
}

function Legend({ items }) {
  return (
    <div className="wire-legend">
      {items.map(([color, label]) => (
        <span key={label}>
          <i style={{ background: color }} />
          {label}
        </span>
      ))}
    </div>
  );
}

/* ---------------- ESP32 ↔ ADS1115 ---------------- */
function AdsDiagram() {
  const espPins = [
    { y: 130, label: "3V3", color: WIRE.pwr },
    { y: 175, label: "GND", color: WIRE.gnd },
    { y: 220, label: "GPIO 21", color: WIRE.sda },
    { y: 265, label: "GPIO 22", color: WIRE.scl },
  ];
  // ADDR is tied to GND on the module itself; saying so in the pad label
  // avoids drawing a jumper that would cross the incoming I²C wires.
  const adsPins = [
    { y: 116, label: "VDD", color: WIRE.pwr },
    { y: 150, label: "GND", color: WIRE.gnd },
    { y: 184, label: "SCL", color: WIRE.scl },
    { y: 218, label: "SDA", color: WIRE.sda },
    { y: 252, label: "ADDR→GND", color: WIRE.gnd },
  ];
  const espX = 232;
  const adsX = 548;

  return (
    <svg viewBox="0 0 780 400" role="img" aria-label="ESP32 to ADS1115 I2C wiring diagram">
      {/* ---- ESP32 board ---- */}
      <rect x="60" y="46" width="172" height="308" rx="6" fill={PCB} stroke={PCB_EDGE} strokeWidth="1.5" />
      <rect x="118" y="30" width="56" height="24" rx="3" fill="#7d858f" />
      <text x="146" y="46" fontFamily="IBM Plex Mono, monospace" fontSize="8" fill="#20242a" textAnchor="middle">USB</text>
      {/* The shield stops short of x=170: the pin labels are right-aligned
          to x=217 and the longest ("GPIO 21") reaches back to ~175, so a
          wider module would sit underneath the text. */}
      <rect x="76" y="92" width="88" height="76" rx="3" fill="#8d959e" />
      <rect x="82" y="98" width="76" height="64" rx="2" fill="#6f777f" />
      <text x="120" y="134" fontFamily="Chakra Petch, sans-serif" fontSize="12" fill="#20242a" textAnchor="middle" fontWeight="600">ESP32</text>
      <text x="146" y="330" fontFamily="Chakra Petch, sans-serif" fontSize="13" fill={SILK} textAnchor="middle" fontWeight="600">ESP32 DevKit V1</text>
      {/* pin header strip */}
      <rect x="224" y="60" width="16" height="280" rx="2" fill="#15181c" />
      {espPins.map((p) => (
        <Pin key={p.label} x={espX} y={p.y} label={p.label} side="left" highlight={p.color} />
      ))}

      {/* ---- ADS1115 board ---- */}
      <rect x="548" y="86" width="172" height="212" rx="6" fill={PCB} stroke={PCB_EDGE} strokeWidth="1.5" />
      {/* Shifted right of x=624 to clear the longest pad label (ADDR→GND) */}
      <rect x="624" y="130" width="70" height="52" rx="3" fill="#8d959e" />
      <text x="659" y="161" fontFamily="Chakra Petch, sans-serif" fontSize="10" fill="#20242a" textAnchor="middle" fontWeight="600">ADS1115</text>
      <text x="634" y="290" fontFamily="Chakra Petch, sans-serif" fontSize="13" fill={SILK} textAnchor="middle" fontWeight="600">ADS1115 · 16-bit ADC</text>
      <rect x="540" y="100" width="16" height="186" rx="2" fill="#15181c" />
      {adsPins.map((p) => (
        <Pin key={p.label} x={adsX} y={p.y} label={p.label} side="right" highlight={p.color} />
      ))}
      {/* analog input side */}
      {[
        { y: 116, label: "A0" },
        { y: 150, label: "A1" },
      ].map((p) => (
        <g key={p.label}>
          <rect x={715} y={p.y - 5} width="10" height="10" rx="1.5" fill={PAD} />
          <text x={731} y={p.y + 3.5} fontFamily="IBM Plex Mono, monospace" fontSize="10" fill={WIRE.sig}>{p.label}</text>
        </g>
      ))}
      <text x="713" y="182" fontFamily="IBM Plex Sans, sans-serif" fontSize="9.5" fill="#767d86">← probe in</text>

      {/* ---- wires ---- */}
      <Wire from={[espX, 130]} to={[adsX, 116]} color={WIRE.pwr} />
      <Wire from={[espX, 175]} to={[adsX, 150]} color={WIRE.gnd} />
      <Wire from={[espX, 265]} to={[adsX, 184]} color={WIRE.scl} />
      <Wire from={[espX, 220]} to={[adsX, 218]} color={WIRE.sda} />
    </svg>
  );
}

/* ---------------- ESP32 ↔ microSD ---------------- */
function SdDiagram() {
  const espX = 232;
  const sdX = 548;
  const pairs = [
    { esp: 120, sd: 108, label: "3V3 → VCC", color: WIRE.pwr },
    { esp: 158, sd: 142, label: "GND → GND", color: WIRE.gnd },
    { esp: 196, sd: 176, label: "GPIO 18 → SCK", color: WIRE.spi1 },
    { esp: 234, sd: 210, label: "GPIO 19 → MISO", color: WIRE.spi2 },
    { esp: 272, sd: 244, label: "GPIO 23 → MOSI", color: WIRE.spi3 },
    { esp: 310, sd: 278, label: "GPIO 5 → CS", color: WIRE.sig },
  ];
  const espLabels = ["3V3", "GND", "GPIO 18", "GPIO 19", "GPIO 23", "GPIO 5"];
  const sdLabels = ["VCC", "GND", "SCK", "MISO", "MOSI", "CS"];

  return (
    <svg viewBox="0 0 780 400" role="img" aria-label="ESP32 to microSD card module SPI wiring diagram">
      <rect x="60" y="46" width="172" height="308" rx="6" fill={PCB} stroke={PCB_EDGE} strokeWidth="1.5" />
      <rect x="118" y="30" width="56" height="24" rx="3" fill="#7d858f" />
      <text x="146" y="46" fontFamily="IBM Plex Mono, monospace" fontSize="8" fill="#20242a" textAnchor="middle">USB</text>
      {/* Same clearance rule as the I²C diagram — see the note there. */}
      <rect x="76" y="80" width="88" height="70" rx="3" fill="#8d959e" />
      <text x="120" y="120" fontFamily="Chakra Petch, sans-serif" fontSize="12" fill="#20242a" textAnchor="middle" fontWeight="600">ESP32</text>
      <text x="146" y="336" fontFamily="Chakra Petch, sans-serif" fontSize="13" fill={SILK} textAnchor="middle" fontWeight="600">ESP32 DevKit V1</text>
      <rect x="224" y="60" width="16" height="290" rx="2" fill="#15181c" />
      {pairs.map((p, i) => (
        <Pin key={espLabels[i]} x={espX} y={p.esp} label={espLabels[i]} side="left" highlight={p.color} />
      ))}

      <rect x="548" y="80" width="180" height="240" rx="6" fill={PCB} stroke={PCB_EDGE} strokeWidth="1.5" />
      <rect x="600" y="120" width="112" height="80" rx="4" fill="#8d959e" />
      <rect x="608" y="128" width="96" height="64" rx="2" fill="#6f777f" />
      <text x="656" y="166" fontFamily="Chakra Petch, sans-serif" fontSize="10" fill="#20242a" textAnchor="middle" fontWeight="600">microSD</text>
      <text x="638" y="308" fontFamily="Chakra Petch, sans-serif" fontSize="13" fill={SILK} textAnchor="middle" fontWeight="600">microSD Card Module</text>
      <rect x="540" y="96" width="16" height="212" rx="2" fill="#15181c" />
      {pairs.map((p, i) => (
        <Pin key={sdLabels[i]} x={sdX} y={p.sd} label={sdLabels[i]} side="right" highlight={p.color} />
      ))}

      {pairs.map((p) => (
        <Wire key={p.label} from={[espX, p.esp]} to={[sdX, p.sd]} color={p.color} />
      ))}
    </svg>
  );
}

/* ---------------- analog front end ---------------- */
function FrontEndDiagram() {
  return (
    <svg viewBox="0 0 780 316" role="img" aria-label="Analog input conditioning schematic">
      <g stroke="#5a636d" strokeWidth="1.6" fill="none" strokeLinecap="round">
        {/* BNC input */}
        <circle cx="44" cy="110" r="11" fill={PCB} />
        <circle cx="44" cy="110" r="3.5" fill={PAD} stroke="none" />
        <path d="M55 110 H96" />
        {/* coupling cap */}
        <path d="M96 96 V124 M108 96 V124" />
        <path d="M108 110 H160" />
        {/* R1 */}
        <rect x="160" y="101" width="48" height="18" rx="2" fill={PCB} />
        <path d="M208 110 H262" />
        {/* R2 to ground */}
        <path d="M234 110 V156" />
        <rect x="225" y="156" width="18" height="46" rx="2" fill={PCB} />
        <path d="M234 202 V226" />
        <path d="M221 226 H247 M225 233 H243 M229 240 H239" />
        {/* op-amp */}
        <path d="M300 72 V148 L372 110 Z" fill={PCB} />
        <path d="M262 110 H300" />
        <path d="M286 88 H300 M286 132 H300" />
        <path d="M396 110 V64 H286 V132" />
        <path d="M372 110 H424" />
        {/* anti-alias R */}
        <rect x="424" y="101" width="48" height="18" rx="2" fill={PCB} />
        <path d="M472 110 H540" />
        {/* anti-alias C to ground */}
        <path d="M506 110 V148" />
        <path d="M493 148 H519 M493 159 H519" />
        <path d="M506 159 V192" />
        <path d="M493 192 H519 M497 199 H515 M501 206 H509" />
        {/* to ADC */}
        <path d="M540 110 H592" />
        <rect x="592" y="80" width="120" height="60" rx="4" fill={PCB} stroke={WIRE.sig} />
      </g>

      <g fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fill="#767d86">
        <text x="20" y="140">BNC IN</text>
        <text x="88" y="86">10 µF</text>
        <text x="166" y="94">10 kΩ</text>
        <text x="252" y="186">10 kΩ</text>
        <text x="310" y="166">LM358</text>
        <text x="430" y="94">10 kΩ</text>
        <text x="527" y="156">0.1 µF</text>
      </g>
      <text x="652" y="108" fontFamily="Chakra Petch, sans-serif" fontSize="12" fill={WIRE.sig} textAnchor="middle" fontWeight="600">ADS1115</text>
      <text x="652" y="125" fontFamily="IBM Plex Mono, monospace" fontSize="9" fill="#767d86" textAnchor="middle">A0 input</text>
      <text x="288" y="92" fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="#a8aeb6">+</text>
      <text x="288" y="138" fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="#a8aeb6">−</text>

      <line x1="20" y1="252" x2="760" y2="252" stroke="#2a3037" />
      {/* Short lines: a single long one ran to the edge of the viewBox and
          clipped once the SVG scaled down. */}
      <g fontFamily="IBM Plex Sans, sans-serif" fontSize="10.5" fill="#a8aeb6">
        <text x="20" y="272">10 µF blocks DC, so you can see ripple riding on a rail.</text>
        <text x="20" y="288">The 10 k pair halves ±10 V into the ADC's range; the LM358 buffers it so the circuit under test isn't loaded.</text>
        <text x="20" y="304">10 k + 0.1 µF rolls off above 160 Hz — that's the anti-alias filter, and it is not optional at 800 SPS.</text>
      </g>
    </svg>
  );
}

export default function Wiring() {
  return (
    <div className="wiring">
      <div className="card">
        <h3>Before you start</h3>
        <ul className="plain">
          <li>Power everything from the ESP32's <strong>3V3</strong> pin, not 5 V — the ADS1115 and most microSD modules are 3.3 V parts, and 5 V can destroy them.</li>
          <li>Every board must share a common <strong>GND</strong> with the ESP32, or readings will be meaningless.</li>
          <li>Wire with the USB cable unplugged, then double-check against the tables before powering up.</li>
        </ul>
        <div className="note warn">
          <p><strong>Never connect this to mains.</strong> The input is referenced to your USB ground — touching a 230 V line with it destroys the board, your laptop, and possibly you. Low-voltage, battery-powered circuits only.</p>
        </div>
      </div>

      <div className="card">
        <h3>1 · ADS1115 analog-to-digital converter (I²C)</h3>
        <p>Four wires carry power and the I²C bus; a fifth ties ADDR to GND on the module itself to select address 0x48.</p>
        <figure className="wire-fig">
          <AdsDiagram />
          <Legend
            items={[
              [WIRE.pwr, "3V3 power"],
              [WIRE.gnd, "Ground"],
              [WIRE.sda, "SDA (data)"],
              [WIRE.scl, "SCL (clock)"],
            ]}
          />
        </figure>
        <table>
          <tbody>
            <tr><th>ESP32</th><th>ADS1115</th><th>Purpose</th></tr>
            <tr><td>3V3</td><td>VDD</td><td>Supply — not 5 V</td></tr>
            <tr><td>GND</td><td>GND</td><td>Common reference</td></tr>
            <tr><td>GPIO 21</td><td>SDA</td><td>I²C data</td></tr>
            <tr><td>GPIO 22</td><td>SCL</td><td>I²C clock</td></tr>
            <tr><td>—</td><td>ADDR → GND</td><td>Sets I²C address 0x48</td></tr>
            <tr><td>—</td><td>A0</td><td>Probe input (via the front end below)</td></tr>
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>2 · microSD card module (SPI)</h3>
        <p>Recordings are written here. Six wires — power, ground, and the four SPI lines.</p>
        <figure className="wire-fig">
          <SdDiagram />
          <Legend
            items={[
              [WIRE.pwr, "3V3 power"],
              [WIRE.gnd, "Ground"],
              [WIRE.spi1, "SCK"],
              [WIRE.spi2, "MISO"],
              [WIRE.spi3, "MOSI"],
              [WIRE.sig, "CS"],
            ]}
          />
        </figure>
        <table>
          <tbody>
            <tr><th>ESP32</th><th>microSD</th><th>Purpose</th></tr>
            <tr><td>3V3</td><td>VCC</td><td>Supply (5 V only if your module has a regulator)</td></tr>
            <tr><td>GND</td><td>GND</td><td>Common reference</td></tr>
            <tr><td>GPIO 18</td><td>SCK</td><td>SPI clock</td></tr>
            <tr><td>GPIO 19</td><td>MISO</td><td>Data from card</td></tr>
            <tr><td>GPIO 23</td><td>MOSI</td><td>Data to card</td></tr>
            <tr><td>GPIO 5</td><td>CS</td><td>Chip select — matches <code>SD_CS_PIN</code></td></tr>
          </tbody>
        </table>
        <div className="note">
          <p>Format the card as <strong>FAT32</strong> before first use. If your module's CS is on a different pin, change <code>SD_CS_PIN</code> at the top of the sketch in the Firmware tab.</p>
        </div>
      </div>

      <div className="card">
        <h3>3 · Analog front end (per channel)</h3>
        <p>This is what turns a real-world signal into something the ADC can safely read. Build it on a separate area of the breadboard and test it with a multimeter before connecting it to A0.</p>
        <figure className="wire-fig">
          <FrontEndDiagram />
        </figure>
        <div className="note">
          <p><strong>Keep analog leads under 5 cm.</strong> Long breadboard jumpers on the input side pick up mains hum, and it lands right in your 16-bit reading. Twist signal and ground together if you must run them further. Add a 0.1 µF cap from VDD to GND on both modules — skipping it gives you noise you'll spend a week chasing.</p>
        </div>
      </div>

      <div className="card">
        <h3>Bring-up order</h3>
        <p>Build it in this order so that when something breaks, you know exactly which stage did it.</p>
        <ol className="steps">
          <li>Power the ESP32 alone. Confirm the on-board LED and a serial "hello" at 115200 baud before anything else touches it.</li>
          <li>Wire only SDA, SCL, 3V3 and GND to the ADS1115. Run an I²C scanner sketch and confirm <code>0x48</code> appears.</li>
          <li>Tie A0 to GND and read it — expect ≈ 0. Tie A0 to 3V3 — expect ≈ 17600 counts at ⅔ gain. That proves the ADC.</li>
          <li>Add the microSD module. Flash the real sketch and confirm the serial log prints <code>SD card ready.</code></li>
          <li>Build the front end separately, verify the divider ratio with a multimeter and a battery, then connect it to A0.</li>
          <li>Feed a known signal and check it against the Data table tab.</li>
        </ol>
      </div>
    </div>
  );
}
