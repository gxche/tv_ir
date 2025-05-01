#include <IRremote.h>

const int RECV_PIN = 6;
IRrecv irrecv(RECV_PIN);
decode_results results;
unsigned long channelUpCode = 0;
unsigned long channelDownCode = 0;
int ir_type = 0;

void setup() {
  Serial.begin(9600);
  irrecv.enableIRIn();
  Serial.println("準備學習遙控器信號");
  Serial.println("請按下遙控器'上一台'按鈕");
}

void loop() {
  if (irrecv.decode(&results)) {
    if (channelUpCode == 0) {
      channelUpCode = results.value;
      ir_type = results.decode_type;
      Serial.print("上一台信號已記錄: 0x");
      Serial.println(channelUpCode, HEX);
      Serial.println("請按下遙控器'下一台'按鈕");
    } else if (channelDownCode == 0) {
      channelDownCode = results.value;
      Serial.print("下一台信號已記錄: 0x");
      Serial.println(channelDownCode, HEX);
      Serial.println("學習完成!");
      
      // 輸出學習結果，以便後續使用
      Serial.println("請將以下代碼複製到發射程式中:");
      Serial.print("上一台代碼: 0x");
      Serial.println(channelUpCode, HEX);
      Serial.print("下一台代碼: 0x");
      Serial.println(channelDownCode, HEX);
      Serial.print("遙控器類型編號: ");
      Serial.println(ir_type);
    }
    irrecv.resume();
    delay(500);
  }
}