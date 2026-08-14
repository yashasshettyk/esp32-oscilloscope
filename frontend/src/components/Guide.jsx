import "./Guide.css";

export default function Guide() {
  return (
    <div className="guide">
      <div className="card">
        <h3>What this is</h3>
        <p>
          A live oscilloscope in the browser. The scope at the top of the
          page is always visible — everything else (data table, recordings,
          device setup) lives in the tabs below it. This page explains what
          every control does.
        </p>
      </div>

      <div className="card">
        <h3>Test vs. Live — top right of the header</h3>
        <ul className="plain">
          <li><strong>Test</strong> — a signal generator running entirely in your browser feeds the scope, so every feature works with no hardware and no network at all. Use this to explore the app or demo it.</li>
          <li><strong>Live</strong> — connects directly to a real ESP32 at the IP you set in Device setup. No device connected shows a clear "No signal" state instead of fake data — this is the mode to leave on once your hardware is wired up, so you never mistake a simulated trace for a real reading.</li>
        </ul>
        <div className="note">
          <p>The mode is a local setting in this browser — it doesn't change anything on the device.</p>
        </div>
      </div>

      <div className="card">
        <h3>Why Live mode looks alarming at first</h3>
        <p>
          There's no server in the middle: your browser opens a connection
          straight to the ESP32 on your own network. Browsers treat that as
          unusual, so the first time you switch to Live you may see a
          permission prompt about <strong>connecting to devices on your local
          network</strong>, and the connection may be labelled{" "}
          <strong>“not secure”</strong>.
        </p>
        <p>
          Both are expected. The "not secure" label just means the ESP32
          serves plain HTTP and has no certificate — which a £4 microcontroller
          on your desk isn't going to have. No data leaves your network.
        </p>
        <div className="note warn">
          <p>
            <strong>On an https:// address, Live mode won't work at all.</strong>{" "}
            Browsers block a secure page from opening a plain-HTTP connection,
            so a hosted copy of this app can't reach your device no matter what
            you allow. Run the app locally over <code>http://</code> for real
            hardware; a hosted copy is still fully usable in Test mode.
          </p>
        </div>
      </div>

      <div className="card">
        <h3>Reading the scope</h3>
        <ul className="plain">
          <li>The grid is 10 divisions wide, 8 tall — the same layout a real bench scope uses.</li>
          <li>Small numbers down the left edge are volts at each horizontal gridline; numbers along the bottom are time offsets from the centre. They update live as you change Volts/div or Time/div.</li>
          <li>The top-left readout (e.g. "CH1 · 1.00 V/div") and top-right ("5.00 ms/div") repeat the current scale for whichever channels are enabled.</li>
          <li>A dashed horizontal line marks the trigger level for the active trigger source channel.</li>
        </ul>
      </div>

      <div className="card">
        <h3>Channel controls (CH1–CH4 tabs)</h3>
        <p>Each channel tab has its own independent settings:</p>
        <ul className="plain">
          <li><strong>Enabled</strong> — whether this channel is sampled and drawn at all.</li>
          <li><strong>Volts / div</strong> — vertical scale. Lower values zoom in on small signals; raise it if the trace is clipping off the top/bottom.</li>
          <li><strong>Gain</strong> (×1/×10/×100) — the actual hardware amplifier gain applied before digitising. Unlike Volts/div (a display setting), this changes what the ADC itself measures — raise it for very small real-world signals, on real hardware.</li>
          <li><strong>Coupling</strong> (DC/AC) — DC shows the signal exactly as-is, including any constant offset. AC removes the offset so you can see small ripple riding on top of a DC level.</li>
        </ul>
      </div>

      <div className="card">
        <h3>Signal generator — Test mode only</h3>
        <p>
          Only shown while in Test mode. This shapes the <em>simulated</em>{" "}
          signal for whichever channel tab is selected — it has no effect on
          a real ESP32's input, since there's nothing to "generate" on a
          real analog pin.
        </p>
        <ul className="plain">
          <li><strong>Waveform</strong> — sine, square, triangle, or PWM.</li>
          <li><strong>Frequency</strong> — keep it under ~300 Hz to match the documented 800 SPS sample rate's usable bandwidth; higher frequencies will visibly alias, which is realistic (a real scope has the same limit relative to its own sample rate) but not usually what you want for a clean demo.</li>
          <li><strong>Amplitude, Noise, Duty</strong> (duty only applies to PWM) — shape the fake signal further.</li>
        </ul>
      </div>

      <div className="card">
        <h3>Zooming the display</h3>
        <ul className="plain">
          <li><strong>Drag the left edge</strong> of the screen up or down to change volts/div — up zooms in, down zooms out. The cursor turns into a vertical resize arrow when you're over the strip.</li>
          <li><strong>Drag the bottom edge</strong> left or right to change time/div — right zooms in, left zooms out.</li>
          <li>The <strong>reset button</strong> in the top-right corner of the screen returns both axes to the default view.</li>
          <li>The Volts/div and Time/div sliders in the panel do the same thing, if you'd rather pick an exact scale.</li>
        </ul>
        <p>
          The range runs from 5 mV/div to 10 V/div vertically and 1 ms/div to
          1 s/div horizontally, so a waveform that overflows the screen can
          always be pulled back into view.
        </p>
      </div>

      <div className="card">
        <h3>Run / Pause</h3>
        <p>
          <strong>Pause</strong> freezes the trace on the last acquired
          window — the scope's HOLD. Zoom, cursors and the graticule all keep
          working on the frozen capture, so you can measure something that
          went past too quickly to catch live. <strong>Run</strong> resumes.
          A "Paused" badge sits on the screen while it's held.
        </p>
      </div>

      <div className="card">
        <h3>Light and dark themes</h3>
        <p>
          The sun/moon button in the header switches between them, including
          the scope screen itself — light theme gives a pale graticule with
          darker traces, the way a scope's print mode looks. Your choice is
          remembered, and on first visit it follows your system setting.
        </p>
      </div>

      <div className="card">
        <h3>Time / div</h3>
        <p>
          Horizontal scale, shared across all channels (a real scope only has
          one timebase). Lower values zoom into a shorter time window; raise
          it to see more cycles or slower signals at once.
        </p>
      </div>

      <div className="card">
        <h3>Trigger</h3>
        <p>Stabilises a repeating waveform so it doesn't drift sideways on screen.</p>
        <ul className="plain">
          <li><strong>Auto</strong> — tries to find a trigger edge; if it can't, it free-runs instead of freezing.</li>
          <li><strong>Rising / Falling</strong> — only locks onto edges crossing the trigger Level in that direction.</li>
          <li><strong>None</strong> — no triggering, just shows the latest samples (useful for noisy or non-repeating signals).</li>
          <li><strong>Level</strong> — the voltage the trigger looks for a crossing at, shown as the dashed line on the scope.</li>
          <li><strong>Source</strong> — which channel the trigger (and the live measurement bar below the scope) reads from.</li>
        </ul>
      </div>

      <div className="card">
        <h3>Cursors — manual measurement</h3>
        <p>
          Toggle <strong>Cursors → Measure</strong> to get two yellow
          vertical (time) and two magenta horizontal (voltage) lines you can
          drag directly on the scope. The panel below the scope shows Δt
          (time between the two vertical cursors), 1/Δt (that interval
          expressed as a frequency), and Δv (voltage between the two
          horizontal cursors) — use this to measure any two points exactly,
          rather than reading the grid by eye.
        </p>
      </div>

      <div className="card">
        <h3>Recording</h3>
        <ul className="plain">
          <li>Type a name in <strong>Recording name</strong> before hitting Record — it's locked in the moment recording starts, so editing the box afterwards won't rename an in-progress capture.</li>
          <li><strong>Record</strong> captures every sample from the trigger-source channel (and any other enabled channels) at full resolution, not just what's visible on screen.</li>
          <li><strong>Stop</strong> saves it — it'll show up in the Recordings tab immediately.</li>
        </ul>
      </div>

      <div className="card">
        <h3>Recordings tab</h3>
        <p>
          Every capture saved on the device's SD card, with its
          frequency/Vpp at a glance. Click one to load it — the scope
          switches into a <strong>Playback</strong> panel with Play/Pause, a
          draggable scrubber, and Restart, and redraws the recorded trace
          exactly as it would have looked live. "Exit playback" returns the
          scope to live data.
        </p>
        <ul className="plain">
          <li><strong>CSV</strong> exports the raw samples for use elsewhere (Excel, Python, etc).</li>
          <li><strong>Delete</strong> permanently removes a recording from the SD card (asks for confirmation first).</li>
        </ul>
        <div className="note">
          <p>Recordings live on the ESP32's SD card, so they need a device configured and reachable. If a capture can't be saved there, the app still shows it immediately and tells you it wasn't stored.</p>
        </div>
      </div>

      <div className="card">
        <h3>Data table tab</h3>
        <p>
          A spreadsheet-style view of samples — index, timestamp, raw ADC
          counts, and converted volts — either the live buffer or a loaded
          recording. <strong>Export CSV</strong> downloads exactly what's
          shown.
        </p>
      </div>

      <div className="card">
        <h3>Device setup tab</h3>
        <p>
          Where you point the app at your ESP32 and configure the device's
          WiFi. The <strong>Device IP</strong> set here is what the whole
          app uses for live data, settings and recordings — there's no
          server in between, the browser talks straight to the device.
        </p>
        <p>
          A freshly flashed device starts its own WiFi network
          (<code>Oscilloscope-Setup</code>) so it's always reachable for
          setup, even before it knows your WiFi. Full walkthrough is on that
          tab itself.
        </p>
      </div>

      <div className="card">
        <h3>The other admin tabs</h3>
        <ul className="plain">
          <li><strong>Setup</strong> — parts list and the full build walkthrough, from ordering components to your first real reading.</li>
          <li><strong>Wiring</strong> — pin-by-pin diagrams for the ADS1115 (I²C), the SD card module (SPI), and the analog front end, plus the bring-up order to follow.</li>
          <li><strong>Firmware</strong> — the complete ESP32 sketch, shown straight from the project's <code>firmware/</code> folder so it always matches what you flash. Copy or download it from there.</li>
        </ul>
        <div className="note">
          <p>These tabs and this guide are hidden until you sign in with the user icon in the header, so a casual user gets a clean scope. That sign-in only hides UI — it isn't a security boundary.</p>
        </div>
      </div>

      <div className="card">
        <h3>The "no signal" screen</h3>
        <p>
          In Live mode with nothing connected, the tube shows a small runner
          game instead of a dead grid — a nod to the offline dinosaur.
          Press <strong>Space</strong> / <strong>↑</strong> or tap the screen
          to jump, <strong>↓</strong> to duck, and the same to restart after
          a crash. Your best distance is kept between sessions.
        </p>
        <p>
          It's purely something to do while you sort the connection out —
          the moment a device starts streaming, the real trace takes over.
        </p>
      </div>

      <div className="note warn">
        <p>
          <strong>This is a hobby-grade instrument.</strong> The documented
          800 SPS sample rate limits usable bandwidth to roughly 300 Hz —
          fine for audio-band signals, PWM duty cycles, sensor outputs and
          mains ripple, not for anything faster. Never probe mains voltage
          or anything outside the ADC's rated input range.
        </p>
      </div>
    </div>
  );
}
