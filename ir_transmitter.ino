#include <IRremote.h>

// 從學習程式獲得的代碼，請替換為您實際學習到的值！
const unsigned long CHANNEL_UP_CODE = 0x10EFA857; // 替換為您記下的上一台代碼
const unsigned long CHANNEL_DOWN_CODE = 0x10EF38C7; // 替換為您記下的下一台代碼
const int IR_TYPE = 3; // 替換為您記下的遙控器類型編號

IRsend irsend;

void setup() {
  Serial.begin(9600);
  Serial.println("IR發射器已啟動");
  Serial.println("輸入'u'切換到上一台, 'd'切換到下一台");
}

void loop() {
  if (Serial.available() > 0) {
    char command = Serial.read();
    
    if (command == 'u') {
      Serial.println("發送上一台信號");
      for (int i = 0; i < 3; i++) { // 發送多次以確保接收
        irsend.sendNEC(CHANNEL_UP_CODE, 32);
        delay(40);
      }
    } 
    else if (command == 'd') {
      Serial.println("發送下一台信號");
      for (int i = 0; i < 3; i++) { // 發送多次以確保接收
        irsend.sendNEC(CHANNEL_DOWN_CODE, 32);
        delay(40);
      }
    }
  }
}