import "./SetupGuide.css";

const PARTS = [
  ["ESP32 DevKit V1", "₹400", "Dual-core 240 MHz, WiFi, 30-pin. Runs everything."],
  ["ADS1115 ADC module", "₹300", "16-bit, 4-channel, I²C. This is why resolution beats a budget bench scope."],
  ["microSD card module + card", "₹250", "SPI. Stores recordings. Any card ≥1 GB, formatted FAT32."],
  ["LM358 op-amp × 3", "₹90", "Dual op-amp, DIP-8. Unity-gain buffer so the divider doesn't load your circuit."],
  ["Resistor kit, 1% metal film", "₹150", "1% matters — the divider ratio sets your voltage accuracy."],
  ["Capacitor kit", "₹100", "Film + ceramic, 1 nF to 100 µF. Anti-alias filter, AC coupling, decoupling."],
  ["Breadboard + jumper wires", "₹150", "830-point board, 120 jumpers. Keep the analog leads short."],
  ["BNC connectors", "₹100", "Panel-mount female, so standard scope probes plug straight in."],
  ["Alligator test leads", "₹50", "For everything that isn't a BNC."],
  ["Micro-USB cable + 5 V adapter", "₹100", "Data-capable cable, not charge-only."],
];

export default function SetupGuide() {
  return (
    <div className="setup-guide">
      <div className="card sg-hero">
        <h3>Build this from scratch</h3>
        <p>
          Everything you need is in this app — parts, wiring, the firmware
          source, and the setup steps. Nothing to install on a server,
          nothing to sign up for. Work through the five stages below in
          order.
        </p>
        <div className="sg-stages">
          {["Gather parts", "Wire it up", "Flash firmware", "Connect WiFi", "First reading"].map((s, i) => (
            <div className="sg-stage" key={s}>
              <span className="sg-num">{String(i + 1).padStart(2, "0")}</span>
              <span>{s}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>1 · Parts</h3>
        <p>Around ₹1,690 total. All widely available online.</p>
        <div className="sg-parts">
          {PARTS.map(([name, price, note]) => (
            <div className="sg-part" key={name}>
              <div className="sg-part-top">
                <span className="sg-part-name">{name}</span>
                <span className="sg-part-price">{price}</span>
              </div>
              <div className="sg-part-note">{note}</div>
            </div>
          ))}
        </div>
        <div className="note">
          <p>Optional but worth it later: a ×10 passive probe (₹600) extends range to ±100 V and protects the ADC. Not needed for a first build.</p>
        </div>
      </div>

      <div className="card">
        <h3>2 · Wire it up</h3>
        <p>
          Full pin-by-pin diagrams are on the <strong>Wiring</strong> tab —
          ADS1115 over I²C, microSD over SPI, and the analog front end. Follow
          the bring-up order at the bottom of that tab so a mistake shows up
          at the stage that caused it.
        </p>
        <div className="note warn">
          <p>Power everything from <strong>3V3</strong>, never 5 V, and give every board a common ground. Wire with USB unplugged.</p>
        </div>
      </div>

      <div className="card">
        <h3>3 · Flash the firmware</h3>
        <ol className="steps">
          <li>Install the <strong>Arduino IDE</strong>, then add ESP32 board support: Preferences → Additional Board Manager URLs → <code>https://espressif.github.io/arduino-esp32/package_esp32_index.json</code>, then Tools → Board Manager → install "esp32".</li>
          <li>Tools → Manage Libraries, install: <code>Adafruit ADS1X15</code>, <code>ArduinoJson</code> (v6), <code>ESP Async WebServer</code>, and <code>AsyncTCP</code>.</li>
          <li>Open the sketch from the <strong>Firmware</strong> tab — copy it, or download the <code>.ino</code> straight from there.</li>
          <li>Select your board (Tools → Board → ESP32 Dev Module) and the right serial port, then Upload.</li>
          <li>Open Serial Monitor at <strong>115200 baud</strong>. You should see the setup AP details and <code>SD card ready.</code></li>
        </ol>
        <div className="note">
          <p>Nothing in the sketch needs editing before flashing — WiFi credentials are set from the app afterwards. The only exception is <code>SD_CS_PIN</code> if your SD module's CS isn't on GPIO 5.</p>
        </div>
      </div>

      <div className="card">
        <h3>4 · Connect it to WiFi</h3>
        <p>A freshly flashed board hosts its own network so it's reachable before it knows yours.</p>
        <ol className="steps">
          <li>On your phone or laptop, join the WiFi network <code>Oscilloscope-Setup</code> — password <code>12345678</code>.</li>
          <li>Open the <strong>Device setup</strong> tab here, set Device IP to <code>192.168.4.1</code>, and hit <strong>Check status</strong>. You should see it respond, including whether the SD card was detected.</li>
          <li>Enter your home or lab WiFi name and password, then <strong>Save to device</strong>. The ESP32 stores them and reboots.</li>
          <li>Reconnect your phone/laptop to your normal WiFi. Find the ESP32's new address from the Serial Monitor or your router's client list, and put that in Device IP.</li>
        </ol>
        <div className="note">
          <p>The setup network stays running alongside your WiFi permanently, so you can always get back to <code>192.168.4.1</code> to reconfigure — no re-flashing, no button-holding.</p>
        </div>
      </div>

      <div className="card">
        <h3>5 · Take your first reading</h3>
        <ol className="steps">
          <li>Flip the header toggle from <strong>Test</strong> to <strong>Live</strong>. The trace is now your real signal.</li>
          <li>Feed something you already know — a PWM pin from another board, or a tone-generator app through a headphone cable — and check the frequency readout against it.</li>
          <li>Hit <strong>Record</strong>, then <strong>Stop</strong>. The capture is written to the SD card and appears under Recordings, where you can replay or export it.</li>
        </ol>
        <p>
          The <strong>Guide</strong> tab explains every control in detail once
          you're up and running.
        </p>
      </div>

      <div className="card">
        <h3>When something looks wrong</h3>
        <table>
          <tbody>
            <tr><th>Symptom</th><th>Usual cause</th></tr>
            <tr><td>Flat line</td><td>ADDR pin floating, or probe ground not connected to ESP32 ground</td></tr>
            <tr><td>50 Hz ripple on everything</td><td>Long input leads. Shorten them and add the 0.1 µF decoupling caps</td></tr>
            <tr><td>Clipped peaks</td><td>Signal exceeds ±6.144 V. Increase the divider ratio or use a ×10 probe</td></tr>
            <tr><td>Frequency reads double</td><td>Noise crossing the midpoint repeatedly — clean up the input</td></tr>
            <tr><td>Trace stutters</td><td>Weak WiFi. Move closer, or use the device's own setup AP</td></tr>
            <tr><td>"No signal" in Live mode</td><td>Wrong Device IP, or the ESP32 isn't on this network — check via Device setup</td></tr>
            <tr><td>Recordings won't save</td><td>SD card missing, not FAT32, or CS pin doesn't match <code>SD_CS_PIN</code></td></tr>
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Honest limits</h3>
        <p>
          800 samples/second gives a usable bandwidth of roughly 300 Hz
          before aliasing. That covers audio-band work, PWM duty cycles,
          sensor outputs, power-supply ripple and 50 Hz mains hum. It does
          not cover an SPI bus or an RF carrier — a real bench scope is five
          orders of magnitude faster, and no amount of software fixes that.
          What you get instead is 16-bit resolution, a price under ₹2,000,
          and an instrument you understand line by line.
        </p>
      </div>
    </div>
  );
}
