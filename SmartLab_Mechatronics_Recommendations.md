# SmartLab Mechatronics Recommendations

**Purpose:** ideas for adding an automated, hardware part to SmartLab so the project has real sensors, actuators and a controller, which is what an *Introduction to Mechatronics* project is usually judged on.

---

## 0. Read this first: it changes the proposal

The current proposal says **"No dedicated hardware"** and has a budget of **ETB 1,100** (labels only). Adding a mechatronic part means:

1. **Talk to Ms. Tewedage before buying anything.** Ask whether a hardware module is expected or welcome, and whether the constraint and budget can be changed.
2. Update Sections 3.3 (constraints), 6 (methodology), 8 (work plan) and 9 (budget) of the proposal.
3. Keep the hardware **small and optional**: the app and server must still work if the hardware is off. Then a hardware problem cannot sink the whole project.

Today is 9 December and the deadline is 14 January, so you have about **5 weeks**, including holidays. Every recommendation below is sized for that.

---

## 1. What makes a project "mechatronic"

A mechatronic system combines four things in one loop:

```mermaid
flowchart LR
    S["Sensors<br/>(measure the world)"] --> C["Controller<br/>(microcontroller + logic)"]
    C --> A["Actuators<br/>(lock, motor, light, buzzer)"]
    A --> W["Physical system<br/>(drawer, bin, door)"]
    W --> S
    C <--> N["Network / software<br/>(your SmartLab server)"]
```

Your project already has the software and network part. What is missing is **sensors + actuators + a controller acting on something physical**. The best idea is the one that fixes a real problem from your proposal, not hardware added for show.

The weakest point in your proposal is this one:

> "Small items are poorly tracked ... recorded by type and quantity as entered by the lab assistant, not as individual units."

So the hardware should help with **small components** and **access control**.

---

## 2. The options

| # | Idea | What it does | Fixes which proposal problem | Difficulty | Fits 5 weeks? |
|---|---|---|---|---|---|
| **A** | **Smart Component Cabinet** (recommended) | Locked drawers open only after a valid checkout in the app; load cells weigh the bins and count how many small parts were taken or returned; LEDs show which drawer to open | Small items poorly tracked; unrecorded taking | Medium | Yes, with 2–3 drawers |
| B | Weight-counting bins only | Same load-cell counting, no locks | Small items poorly tracked | Low–Medium | Yes, easiest safe choice |
| C | Self-service return box | Student scans ID at a box (ESP32-CAM), drops items through a slot, break-beam sensor detects the drop, servo flap closes | Slow counter, returns outside lab hours | Medium–High | Risky |
| D | Pick-to-light shelf | LED strip lights the shelf position of each item in the checkout list | Slow checkout, finding items | Low | Yes, good add-on to A or B |
| E | Fixed counter scanner station | ESP32-CAM or a camera on a stand scans cards and labels instead of a hand-held phone | Scan reliability | Medium | Possible, but adds little over the phone |
| F | RFID tags on items | RFID reader identifies items automatically | Scanning speed | Medium | Not recommended: proposal explains RFID does not fit AAU ID cards, and tags cost more |

### Recommendation

Build **Option A in a reduced form**: a small cabinet with **2 or 3 locked drawers**, a **load cell under each small-part bin**, and **one LED per drawer** (Option D's idea, built in). If time gets short, drop the locks and you still have Option B, which already works and is still a real mechatronic system.

---

## 3. Option A in detail: Smart Component Cabinet

### 3.1 How it works for the user

1. The lab assistant does a checkout in the app as usual and adds, for example, "LED 5mm × 10".
2. When the checkout is confirmed, the server tells the cabinet: *open drawer 2, expect 10 LEDs to be removed*.
3. The cabinet **unlocks drawer 2** and **lights its green LED**.
4. The assistant (or student) takes LEDs from the bin. The **load cell** measures the weight drop and converts it to a count.
5. When the drawer is closed (a **reed switch** detects it), the cabinet **locks again**, and sends the measured count to the server.
6. The server compares: requested 10, measured 10 → OK. Measured 12 → the loan is updated or flagged on the staff dashboard and the assistant is alerted in the app.
7. On return the same happens in reverse: the weight increase tells the system how many came back.

This closes the gap in your proposal: small items are now **measured**, not just typed in.

### 3.2 Block diagram

```mermaid
flowchart TB
    subgraph Cabinet
        ESP["ESP32 DevKit<br/>(Wi-Fi controller)"]
        LC1["Load cell 1 + HX711"] --> ESP
        LC2["Load cell 2 + HX711"] --> ESP
        RS["Reed switches<br/>(drawer closed?)"] --> ESP
        ESP --> DRV["MOSFET or relay module"]
        DRV --> SOL["12 V solenoid locks"]
        ESP --> LED["LEDs / WS2812 strip"]
        ESP --> BZ["Buzzer"]
        ESP --> OLED["Small OLED display<br/>(optional)"]
        PSU["12 V 2 A adapter"] --> DRV
        PSU --> BUCK["Buck converter 12 V -> 5 V"] --> ESP
    end
    ESP <-- "Wi-Fi: MQTT or HTTPS" --> SRV["SmartLab server"]
    SRV <--> APP["Mobile app"]
```

### 3.3 Parts list (bill of materials)

Prices are **rough estimates only**. Check them at local electronics shops (or ask the lab whether they already have parts, which is likely for ESP32, sensors and LEDs) before updating the budget.

| Part | Qty (3 drawers) | Purpose | Est. unit (ETB) | Notes |
|---|---|---|---|---|
| ESP32 DevKit V1 | 1 | Controller with Wi-Fi | 800 – 1,500 | The lab probably lends these, ask to use one |
| Bar load cell, 1 kg | 3 | Weigh each bin | 300 – 600 | 1 kg gives better resolution than 5 kg for light parts |
| HX711 amplifier module | 3 | Reads the load cell (24-bit ADC) | 150 – 300 | Often sold together with the load cell |
| 12 V mini solenoid lock (cabinet type) | 3 | Lock drawers | 500 – 1,000 | Choose **fail-safe** or add a manual key, see 3.6 |
| Logic-level MOSFET module (e.g. IRLZ44N) or 4-channel relay module | 1 set | Switch the 12 V locks from 3.3 V pins | 300 – 600 | Include flyback diodes (1N4007) |
| Reed switch + magnet | 3 | Drawer open / closed | 50 – 150 | |
| LEDs (red/green) or WS2812 strip | 1 set | Show which drawer to use | 100 – 400 | |
| Active buzzer | 1 | Sound on unlock and errors | 30 – 80 | |
| 0.96" OLED (I2C) | 1 | Show status (optional) | 300 – 500 | |
| 12 V 2 A DC adapter | 1 | Power for locks | 300 – 600 | |
| Buck converter (LM2596) 12 V → 5 V | 1 | Power for ESP32 | 150 – 300 | |
| Cabinet: plywood or MDF drawers, or a modified plastic drawer organiser | 1 | Structure | 800 – 2,000 | A plastic 3-drawer organiser from the market is the fastest |
| Wires, terminal blocks, perfboard, screws | 1 lot | Assembly | 300 – 600 | |
| **Rough total** | | | **≈ ETB 7,000 – 14,000** | Much lower if the lab provides the ESP32, sensors and modules |

**Cheaper Option B** (no locks, no relays, no 12 V supply): ESP32 + 3 load cells + 3 HX711 + LEDs + a simple shelf ≈ **ETB 3,000 – 5,500**.

### 3.4 Wiring notes

- **HX711:** each module needs 2 pins (DT, SCK). Three modules = 6 GPIO pins. Use pins like 16/17, 18/19, 21/22 (avoid boot-strapping pins 0, 2, 12, 15).
- **Solenoids:** never connect them directly to the ESP32. ESP32 pin → MOSFET gate (with a 10 kΩ pull-down) → solenoid. A **flyback diode** across every solenoid is required or the voltage spike can damage the board.
- **Reed switches:** to GPIO with `INPUT_PULLUP`; closed drawer = LOW.
- **Power:** one 12 V adapter for the locks, a buck converter to 5 V for the ESP32's VIN. Connect all grounds together.
- **Load cell mounting:** one end of the bar screwed to the drawer base, the other end to the bin platform, with a gap so the bar can bend. Bad mounting is the most common cause of wrong readings.

### 3.5 Counting parts by weight

```
count = round( (weight_before - weight_after) / unit_weight )
```

- **Calibrate** each load cell with a known weight (a 100 g or 200 g mass) and store the factor in the ESP32's flash (`Preferences` library).
- **Unit weight:** weigh 50 pieces and divide by 50. Store it on the server per item type (add a `unitWeightGrams` column to `ITEM_TYPE`).
- **Tare** when the drawer closes and the reading is stable (for example, 10 readings within ±0.2 g).
- **Limits:** with a 1 kg load cell and HX711, expect about ±0.1–0.3 g noise after averaging. Counting works well for parts of **about 1 g or more** (sensors, modules, buttons, potentiometers, 10 cm jumper bundles). Very light parts (single resistors, single small LEDs at around 0.2–0.3 g) cannot be counted reliably one by one. For those, sell them in **fixed packs** (e.g. a bag of 10) and count the packs.
- **Tolerance rule:** if the measured count differs from the requested count by more than 1 unit, flag it instead of silently accepting.

This is also a good report topic: you can measure and present the counting accuracy as a performance specification (e.g. "≥ 95% of counts within ±1 unit for parts ≥ 1 g").

### 3.6 Safety and fail-safes

- **Lock type:** a *fail-secure* lock stays locked without power; a *fail-safe* lock opens without power. For a student lab, use fail-secure only if there is also a **manual key override**, otherwise a power cut locks the parts away.
- **Solenoid duty:** many cheap solenoids overheat if powered for long. Only pulse them (e.g. 3–5 seconds to unlock), never hold them on.
- **Timeout:** if the drawer is not opened within 30 seconds after unlocking, re-lock and report "not opened".
- **Offline:** if the cabinet loses Wi-Fi, it stays locked, shows "offline" on the OLED or by blinking red, and the lab assistant uses the manual key and records the loan in the app the normal way.
- **Enclosure:** cover all 12 V wiring and terminals; no exposed metal near the bins.

### 3.7 Controller logic (state machine)

This is the part to draw and explain in your report.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Unlocking: server command OPEN(drawer, expectedQty)
    Unlocking --> WaitOpen: pulse solenoid, LED green, beep
    WaitOpen --> Idle: 30 s timeout (report NOT_OPENED)
    WaitOpen --> Open: reed switch = open
    Open --> Settling: reed switch = closed
    Settling --> Reporting: weight stable
    Reporting --> Idle: send measured count, LED off
    Open --> Alarm: open more than 2 min
    Alarm --> Settling: drawer closed
    Idle --> Alarm: drawer opened without command (forced)
```

### 3.8 Connecting the cabinet to SmartLab

Recommended: **MQTT**. The ESP32 keeps one light connection open to a broker and gets commands instantly.

- Broker: a free hosted broker (for example HiveMQ Cloud free tier) or Mosquitto on the same server.
- Topics:

| Topic | Direction | Example payload |
|---|---|---|
| `smartlab/cabinet1/cmd` | server → cabinet | `{"cmd":"OPEN","drawer":2,"loanLineId":"...","expectedQty":10,"mode":"CHECKOUT"}` |
| `smartlab/cabinet1/event` | cabinet → server | `{"event":"COUNT","drawer":2,"loanLineId":"...","measuredQty":10,"grams":3.1}` |
| `smartlab/cabinet1/status` | cabinet → server | `{"online":true,"drawers":[{"id":1,"closed":true,"grams":412.3}, ...]}` (every 30 s, plus MQTT last-will = offline) |

Server changes needed (small):

- Table `CABINET_SLOT` linking a drawer to an item type.
- On `POST /loans` with small items stored in the cabinet, publish an `OPEN` command.
- On a `COUNT` event, update the loan line and stock, or create a discrepancy flag for the dashboard.
- Dashboard: show cabinet online/offline and live bin weights. This makes a very good demo.

Mobile app changes (small): after checkout, show "Drawer 2 unlocked, take 10 LEDs", then "Counted 10 ✓" when the event arrives (poll the loan or use a WebSocket).

Simpler alternative if MQTT feels like too much: the ESP32 polls `GET /devices/cabinet1/commands` every 2 seconds over HTTPS. It is slower and uses more data, but it is easier to debug.

Security: give the cabinet its own device token; the server only accepts events from that token, and only `OPEN` commands for loans that really exist.

### 3.9 ESP32 software

- **Arduino IDE or PlatformIO**, Arduino framework.
- Libraries: `HX711` (bogde), `PubSubClient` (MQTT) or `HTTPClient`, `ArduinoJson`, `Preferences`, `Adafruit_SSD1306` (OLED), `Adafruit_NeoPixel` (if using WS2812).
- Structure: one non-blocking loop (no long `delay()` calls), with the state machine above, a weight reader that averages readings, and the network client with automatic reconnect.

---

## 4. Suggested 5-week plan for the hardware

Run this **in parallel** with the app work, with 1–2 group members on hardware.

| Dates | Hardware work | Milestone |
|---|---|---|
| 9 – 14 Dec | Advisor approval, collect or buy parts, test one load cell + HX711 on the ESP32, calibrate | One bin weighs correctly |
| 15 – 21 Dec | Counting by weight with real components, test accuracy; drive one solenoid through the MOSFET; reed switch | One drawer: unlock → take → count |
| 22 – 28 Dec | Build the cabinet (2–3 drawers), wiring on perfboard, MQTT link to the server | Server can open a drawer and receive counts |
| 29 Dec – 9 Jan | Integrate with the app checkout and return; dashboard status; pilot tests | Full demo with the app |
| 10 – 14 Jan | Accuracy measurements, photos, wiring diagram, report section | Ready for submission |

**Decision point on 21 December:** if the solenoid part is not working by then, drop the locks and finish with weight-counting bins (Option B). You will still have a complete mechatronic system.

---

## 5. New performance specifications you could add

| Metric | Target | How to verify |
|---|---|---|
| Counting accuracy (parts ≥ 1 g) | ≥ 95% of counts within ±1 unit | 50 test removals of known quantities |
| Unlock response time | Drawer unlocks ≤ 3 s after checkout confirmation | Timestamp of command vs reed switch |
| Unauthorised access | 100% of drawer openings without a command raise an alert | Forced-open tests |
| Offline behaviour | Cabinet stays locked and reports offline within 60 s of Wi-Fi loss | Turn off the router during a test |

---

## 6. Other ideas if you want something different

- **Overdue status light at the counter:** an ESP32 with an LED tower (green/yellow/red) showing how many loans are overdue. Very easy, but light on "mechanical".
- **Automatic return chute:** items dropped into a chute pass an IR break-beam sensor and a camera; a servo gate sorts "scanned" vs "unknown" items. Impressive but hard in 5 weeks.
- **Inventory audit shelf:** a camera on a servo pan mechanism scans all item QR labels on a shelf at night and reports which items are missing. A good *future work* idea for the report.

---

## 7. Learning resources (search for these)

- "ESP32 HX711 load cell calibration tutorial" (Random Nerd Tutorials has a clear one)
- "ESP32 MOSFET solenoid lock flyback diode"
- "ESP32 MQTT PubSubClient JSON"
- "Counting parts by weight load cell"
- "Finite state machine Arduino non-blocking millis()"
