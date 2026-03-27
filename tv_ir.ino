// IR Send pin must be defined BEFORE including IRremote.
#define IR_RECEIVE_PIN 6
#define IR_SEND_PIN    8

#include <IRremote.hpp>

#define LEARN_TIMEOUT_MS 5000

// ── NEC timing (µs) ──────────────────────────────────────────────────────────
#define NEC_HDR_MARK   9000
#define NEC_HDR_SPACE  4500
#define NEC_BIT_MARK    562
#define NEC_ONE_SPACE  1687
#define NEC_ZERO_SPACE  562

// 38 kHz carrier: HIGH ≈ 8 µs + LOW ≈ 18 µs → 26 µs period
void irMark(unsigned int us) {
    unsigned long t = micros();
    while (micros() - t < us) {
        digitalWrite(IR_SEND_PIN, HIGH);
        delayMicroseconds(8);
        digitalWrite(IR_SEND_PIN, LOW);
        delayMicroseconds(18);
    }
}

void irSpace(unsigned int us) {
    digitalWrite(IR_SEND_PIN, LOW);
    delayMicroseconds(us);
}

// Send one NEC 32-bit frame (addr + ~addr + cmd + ~cmd, LSB first).
void sendNEC_manual(uint8_t addr, uint8_t cmd) {
    uint32_t data = (uint32_t)addr
                  | ((uint32_t)(uint8_t)(~addr) << 8)
                  | ((uint32_t)cmd              << 16)
                  | ((uint32_t)(uint8_t)(~cmd)  << 24);

    irMark(NEC_HDR_MARK);
    irSpace(NEC_HDR_SPACE);
    for (uint8_t i = 0; i < 32; i++) {
        irMark(NEC_BIT_MARK);
        irSpace((data & 1) ? NEC_ONE_SPACE : NEC_ZERO_SPACE);
        data >>= 1;
    }
    irMark(NEC_BIT_MARK);
    irSpace(40000);
}

// ── State machine ─────────────────────────────────────────────────────────────
enum SketchState { IDLE, LEARNING };
SketchState state = IDLE;
unsigned long learnStartMs = 0;

void setup() {
    pinMode(IR_SEND_PIN, OUTPUT);
    digitalWrite(IR_SEND_PIN, LOW);
    Serial.begin(9600);
    IrReceiver.begin(IR_RECEIVE_PIN, DISABLE_LED_FEEDBACK);
    Serial.println("READY");
}

void loop() {
    if (state == IDLE) handleSerial();
    else               handleLearning();
}

// ── Serial command dispatcher ─────────────────────────────────────────────────
void handleSerial() {
    if (!Serial.available()) return;
    String line = Serial.readStringUntil('\n');
    line.trim();

    if (line == "LEARN_POWER" || line == "LEARN_UP" || line == "LEARN_DOWN") {
        state = LEARNING;
        learnStartMs = millis();
        IrReceiver.start();
        Serial.println("WAITING");
    } else if (line.startsWith("SEND:")) {
        handleSend(line);
    }
}

unsigned long parseToken(const String& token) {
    if (token.startsWith("0x") || token.startsWith("0X"))
        return strtoul(token.c_str(), NULL, 16);
    return (unsigned long)atol(token.c_str());
}

// ── Send handler ──────────────────────────────────────────────────────────────
// Command format: SEND:PROTO:0xADDR:0xCMD:BITS:0xRAWDATA:REPEATS
void handleSend(const String& line) {
    unsigned long parts[8] = {0};
    int idx = 5, partNum = 0;
    String token = "";

    for (int i = idx; i <= (int)line.length(); i++) {
        char c = (i < (int)line.length()) ? line[i] : ':';
        if (c == ':') {
            token.trim();
            if (partNum < 8) parts[partNum] = parseToken(token);
            partNum++;
            token = "";
        } else {
            token += c;
        }
    }

    if (partNum < 6) { Serial.println("ERROR:PARSE"); return; }

    uint32_t rawdata = (uint32_t)parts[4];
    uint8_t  nAddr   = (uint8_t)(rawdata & 0xFF);
    uint8_t  nCmd    = (uint8_t)((rawdata >> 16) & 0xFF);

    IrReceiver.stop();
    sendNEC_manual(nAddr, nCmd);
    IrReceiver.start();

    Serial.println("SENT");
}

// ── Learning handler ──────────────────────────────────────────────────────────
void handleLearning() {
    if (millis() - learnStartMs > LEARN_TIMEOUT_MS) {
        state = IDLE;
        Serial.println("ERROR:TIMEOUT");
        return;
    }

    if (!IrReceiver.decode()) return;

    if (IrReceiver.decodedIRData.flags & IRDATA_FLAGS_IS_REPEAT) {
        IrReceiver.resume();
        return;
    }

    if (IrReceiver.decodedIRData.protocol == UNKNOWN) {
        IrReceiver.resume();
        state = IDLE;
        Serial.println("ERROR:UNKNOWN_PROTOCOL");
        return;
    }

    uint8_t  proto   = (uint8_t)IrReceiver.decodedIRData.protocol;
    uint16_t addr    = IrReceiver.decodedIRData.address;
    uint16_t cmd     = IrReceiver.decodedIRData.command;
    uint8_t  bits    = IrReceiver.decodedIRData.numberOfBits;
    uint32_t rawdata = IrReceiver.decodedIRData.decodedRawData;

    Serial.print("CODE:");
    Serial.print(proto);
    Serial.print(":0x"); Serial.print(addr, HEX);
    Serial.print(":0x"); Serial.print(cmd, HEX);
    Serial.print(":"); Serial.print(bits);
    Serial.print(":0x"); Serial.println(rawdata, HEX);
    Serial.println("DONE");

    IrReceiver.resume();
    state = IDLE;
}
